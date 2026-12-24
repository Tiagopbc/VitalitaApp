import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFinishWorkoutFlow } from './useFinishWorkoutFlow';
import { workoutService } from '../../services/workoutService';

vi.mock('../../services/workoutService', () => ({
    SESSION_LIMITS: { achievementCheck: 300 },
    workoutService: { getRecentSessions: vi.fn() }
}));
vi.mock('../../utils/motionPreferences', () => ({ prefersReducedMotion: () => true }));

const SAVED_ID = 'sessao-salva';
const user = { uid: 'user-1' };

const supino = weight => [{ name: 'Supino', sets: [{ weight: String(weight), reps: '10', completed: true }] }];
const session = (id, weight, completedAt) => ({ id, completedAt, exercises: supino(weight) });
const previous = session('sessao-anterior', 50, new Date('2026-12-15T10:00:00Z'));

function renderFlow(finishSession) {
    const setIsFinished = vi.fn();
    const { result } = renderHook(() => useFinishWorkoutFlow({ user, finishSession, setIsFinished }));
    const finish = weight => act(() => (
        result.current.handleFinishWorkout({ exercises: supino(weight), elapsedSeconds: 1800 })
    ));
    return { result, setIsFinished, finish };
}

describe('useFinishWorkoutFlow', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('não compara o treino consigo quando o histórico só chega depois de salvar', async () => {
        let resolveHistory;
        workoutService.getRecentSessions.mockReturnValue(new Promise(resolve => { resolveHistory = resolve; }));
        // A leitura termina depois da gravação e já traz a sessão recém-salva.
        const finishSession = vi.fn(async () => {
            resolveHistory([session(SAVED_ID, 60, new Date()), previous]);
            return SAVED_ID;
        });
        const { result, finish } = renderFlow(finishSession);

        await finish(60);

        expect(result.current.evolution).toEqual([
            { name: 'Supino', weight: 60, increase: 10, isRecord: true }
        ]);
    });

    it('mantém as outras sessões na comparação', async () => {
        const heavier = session('sessao-mais-pesada', 80, new Date('2026-12-01T10:00:00Z'));
        workoutService.getRecentSessions.mockResolvedValue([session(SAVED_ID, 60, new Date()), previous, heavier]);
        const { result, finish } = renderFlow(vi.fn().mockResolvedValue(SAVED_ID));

        await finish(60);

        expect(result.current.evolution).toEqual([
            { name: 'Supino', weight: 60, increase: 10, isRecord: false }
        ]);
    });

    it('fecha o treino sem evolução quando o histórico não carrega', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        workoutService.getRecentSessions.mockRejectedValue(new Error('offline'));
        const { result, finish } = renderFlow(vi.fn().mockResolvedValue(SAVED_ID));

        await finish(60);

        expect(result.current.evolution).toEqual([]);
        expect(result.current.showFinishModal).toBe(true);
        expect(result.current.isFinishingSession).toBe(false);
    });

    it('reativa o treino quando salvar falha', async () => {
        workoutService.getRecentSessions.mockResolvedValue([previous]);
        const { result, setIsFinished, finish } = renderFlow(vi.fn().mockResolvedValue(false));

        await finish(60);

        expect(setIsFinished.mock.calls).toEqual([[true], [false]]);
        expect(result.current.frozenSession).toBeNull();
        expect(result.current.showFinishModal).toBe(false);
        expect(result.current.evolution).toEqual([]);
    });
});
