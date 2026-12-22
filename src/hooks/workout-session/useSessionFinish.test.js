import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSessionFinish } from './useSessionFinish';
import { activeSessionService } from '../../services/sessions/activeSessionService';
import { saveFinishedSession } from '../../services/sessions/finishedSessionService';
import { notify } from '../../utils/notifyStore';

vi.mock('../../services/sessions/activeSessionService', () => ({ activeSessionService: { remove: vi.fn() } }));
vi.mock('../../services/sessions/finishedSessionService', () => ({ saveFinishedSession: vi.fn() }));
vi.mock('../../services/workoutService', () => ({
    workoutService: { markTemplatePerformed: vi.fn().mockResolvedValue() }
}));
vi.mock('../../utils/notifyStore', () => ({ notify: { info: vi.fn() } }));

function setup() {
    const props = {
        workoutId: 'treino-1',
        profileId: 'user-1',
        backupKey: 'k',
        template: { name: 'Treino A' },
        exercises: [{ id: 'ex-1', name: 'Supino', sets: [{ id: 's1', weight: '40', reps: '10', completed: true }] }],
        setError: vi.fn(),
        setLoading: vi.fn(),
        setSessionVersion: vi.fn(),
        setSyncState: vi.fn()
    };
    return { props, ...renderHook(() => useSessionFinish(props)) };
}

async function finish(result) {
    let returned;
    await act(async () => { returned = await result.current.finishSession(125); });
    return returned;
}

describe('useSessionFinish', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(console, 'error').mockImplementation(() => {});
        activeSessionService.remove.mockResolvedValue();
    });

    it('devolve o id da sessão e monta o documento', async () => {
        saveFinishedSession.mockResolvedValue({ sessionId: 'sessao-1', status: 'confirmed' });
        const { result } = setup();
        await expect(finish(result)).resolves.toBe('sessao-1');

        const { buildPayload } = saveFinishedSession.mock.calls[0][0];
        expect(buildPayload(() => 'agora')).toMatchObject({
            userId: 'user-1', templateId: 'treino-1', elapsedSeconds: 125, completedAt: 'agora'
        });
        expect(notify.info).not.toHaveBeenCalled();
    });

    it('na fila: conclui sem esperar a limpeza, que também depende de rede', async () => {
        saveFinishedSession.mockResolvedValue({ sessionId: 'sessao-1', status: 'queued' });
        activeSessionService.remove.mockReturnValue(new Promise(() => {}));
        const { result } = setup();
        await expect(finish(result)).resolves.toBe('sessao-1');
        expect(notify.info).toHaveBeenCalled();
        expect(result.current.saving).toBe(false);
    });

    it('falha na limpeza depois de salvar não vira erro de salvamento', async () => {
        saveFinishedSession.mockResolvedValue({ sessionId: 'sessao-1', status: 'confirmed' });
        activeSessionService.remove.mockRejectedValue(new Error('x'));
        const { result, props } = setup();
        await expect(finish(result)).resolves.toBe('sessao-1');
        expect(props.setError).not.toHaveBeenCalled();
    });

    it('sessão recusada: mostra erro e preserva a sessão ativa', async () => {
        saveFinishedSession.mockRejectedValue(new Error('permission-denied'));
        const { result, props } = setup();
        await expect(finish(result)).resolves.toBe(false);
        expect(props.setError).toHaveBeenCalledWith('Erro ao salvar treino.');
        expect(activeSessionService.remove).not.toHaveBeenCalled();
    });
});
