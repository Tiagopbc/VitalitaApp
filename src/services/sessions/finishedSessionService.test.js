import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getFirestoreDeps } from '../../firebaseDb';
import { notify } from '../../utils/notifyStore';
import { readPendingBackup, saveFinishedSession } from './finishedSessionService';
import { readSessionBackup, writeSessionBackup } from './sessionRecoveryService';

vi.mock('../../firebaseDb', () => ({ getFirestoreDeps: vi.fn() }));
vi.mock('../observabilityService', () => ({ captureTechnicalError: vi.fn() }));
vi.mock('../../utils/notifyStore', () => ({ notify: { error: vi.fn() } }));

const KEY = 'workout_backup_user-1_treino-1';
const exercises = [{ id: 'ex-1', name: 'Supino', sets: [{ id: 's1', weight: '40', completed: true }] }];

// Escrita que só se resolve quando o teste manda, como o Firestore sem rede.
function controlledWrite() {
    let resolve;
    let reject;
    const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
}

function save() {
    return saveFinishedSession({ backupKey: KEY, exercises, elapsedSeconds: 60, buildPayload: () => ({}) });
}

describe('finishedSessionService', () => {
    let write;

    beforeEach(() => {
        vi.useFakeTimers();
        vi.clearAllMocks();
        vi.spyOn(console, 'error').mockImplementation(() => {});
        localStorage.clear();
        write = controlledWrite();
        getFirestoreDeps.mockResolvedValue({
            db: {},
            collection: vi.fn(),
            doc: vi.fn(() => ({ id: 'sessao-1' })),
            setDoc: vi.fn(() => write.promise),
            serverTimestamp: vi.fn()
        });
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('confirmada pelo servidor: apaga o backup', async () => {
        write.resolve();
        await expect(save()).resolves.toEqual({ sessionId: 'sessao-1', status: 'confirmed' });
        expect(readSessionBackup(KEY)).toBeNull();
    });

    it('sem rede: não trava e guarda o backup marcado até o servidor confirmar', async () => {
        vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
        const saving = save();
        await vi.advanceTimersByTimeAsync(300);
        await expect(saving).resolves.toEqual({ sessionId: 'sessao-1', status: 'queued' });
        expect(readSessionBackup(KEY)).toMatchObject({ finishedSessionId: 'sessao-1', exercises });

        write.resolve();
        await vi.advanceTimersByTimeAsync(0);
        expect(readSessionBackup(KEY)).toBeNull();
    });

    it('rede ruim (onLine, mas sem resposta): desiste de esperar em 4 s', async () => {
        const saving = save();
        await vi.advanceTimersByTimeAsync(4000);
        await expect(saving).resolves.toMatchObject({ status: 'queued' });
    });

    it('confirmação tardia não apaga o backup de um treino novo da mesma ficha', async () => {
        const saving = save();
        await vi.advanceTimersByTimeAsync(4000);
        await saving;
        writeSessionBackup(KEY, { exercises, elapsedSeconds: 5 });

        write.resolve();
        await vi.advanceTimersByTimeAsync(0);
        expect(readSessionBackup(KEY)).toMatchObject({ elapsedSeconds: 5 });
    });

    it('recusa imediata: rejeita e mantém o backup', async () => {
        write.reject(new Error('permission-denied'));
        await expect(save()).rejects.toThrow('permission-denied');
        expect(readSessionBackup(KEY)).toMatchObject({ exercises });
    });

    it('recusa tardia: avisa e mantém o backup', async () => {
        const saving = save();
        await vi.advanceTimersByTimeAsync(4000);
        await saving;
        write.reject(new Error('permission-denied'));
        await vi.advanceTimersByTimeAsync(0);
        expect(notify.error).toHaveBeenCalled();
        expect(readSessionBackup(KEY)).toMatchObject({ exercises });
    });
});

describe('readPendingBackup', () => {
    const snap = exists => ({ exists: () => exists });
    const deps = overrides => ({
        db: {},
        doc: vi.fn(),
        getDocFromCache: vi.fn().mockRejectedValue(new Error('unavailable')),
        getDoc: vi.fn().mockRejectedValue(new Error('permission-denied')),
        ...overrides
    });

    beforeEach(() => localStorage.clear());

    it('treino em andamento volta como está, sem consultar o Firestore', async () => {
        writeSessionBackup(KEY, { exercises, elapsedSeconds: 5 });
        const d = deps();
        await expect(readPendingBackup(d, KEY)).resolves.toMatchObject({ elapsedSeconds: 5 });
        expect(d.getDocFromCache).not.toHaveBeenCalled();
    });

    it.each([
        ['na fila (só no cache)', { getDocFromCache: vi.fn().mockResolvedValue(snap(true)) }],
        ['no servidor', { getDoc: vi.fn().mockResolvedValue(snap(true)) }]
    ])('treino já finalizado %s: descarta o backup', async (_, overrides) => {
        writeSessionBackup(KEY, { exercises, elapsedSeconds: 5, finishedSessionId: 'sessao-1' });
        await expect(readPendingBackup(deps(overrides), KEY)).resolves.toBeNull();
        expect(readSessionBackup(KEY)).toBeNull();
    });

    it('sessão que não chegou a ser salva: recupera o treino', async () => {
        writeSessionBackup(KEY, { exercises, elapsedSeconds: 5, finishedSessionId: 'sessao-1' });
        await expect(readPendingBackup(deps(), KEY)).resolves.toMatchObject({ exercises });
    });
});
