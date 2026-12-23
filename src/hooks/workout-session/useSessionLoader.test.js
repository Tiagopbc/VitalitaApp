import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getFirestoreDeps } from '../../firebaseDb';
import { useSessionLoader } from './useSessionLoader';

vi.mock('../../firebaseDb', () => ({ getFirestoreDeps: vi.fn() }));
vi.mock('../../services/observabilityService', () => ({ captureTechnicalError: vi.fn() }));

const template = { name: 'Treino A', exercises: [{ id: 'ex-1', name: 'Supino', sets: 1, reps: '10' }] };

// 40 sessões da mesma ficha; a mais recente (40 kg) é a última pelo id, que é
// a ordem em que o Firestore devolve quando a consulta não tem orderBy.
const sessions = Array.from({ length: 40 }, (_, i) => ({
    completedAt: new Date(2026, 0, i + 1),
    exercises: [{ id: 'ex-1', name: 'Supino', sets: [{ weight: String(i + 1), reps: '10', completed: true }] }]
}));

function fakeDeps({ indexMissing = false } = {}) {
    const asDoc = data => ({ exists: () => Boolean(data), data: () => data });
    return {
        db: {},
        doc: (_, name) => name,
        getDoc: async () => asDoc(template),
        getDocFromServer: async name => asDoc(name === 'workout_templates' ? template : null),
        collection: vi.fn(),
        where: () => ({}),
        orderBy: (field, direction) => ({ orderBy: field, direction }),
        limit: count => ({ limit: count }),
        query: (_, ...constraints) => Object.assign({}, ...constraints),
        getDocs: vi.fn(async ({ orderBy, direction, limit }) => {
            if (orderBy && indexMissing) throw new Error('failed-precondition');
            const ordered = orderBy
                ? [...sessions].sort((a, b) => (direction === 'desc' ? b[orderBy] - a[orderBy] : a[orderBy] - b[orderBy]))
                : sessions;
            return { docs: ordered.slice(0, limit ?? ordered.length).map(asDoc) };
        })
    };
}

async function loadExercises() {
    const setExercises = vi.fn();
    const noop = () => {};
    const props = {
        workoutId: 'treino-1', profileId: 'user-1', backupKey: 'k', sessionVersion: 0, setExercises,
        setTemplate: noop, setInitialElapsed: noop, setError: noop, setSyncState: noop,
        setSessionConflict: noop, setProgression: noop, lastSyncedRef: { current: '' }
    };
    renderHook(() => useSessionLoader(props));
    await waitFor(() => expect(setExercises).toHaveBeenCalled());
    return setExercises.mock.calls[0][0];
}

describe('useSessionLoader: carga anterior', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.spyOn(console, 'warn').mockImplementation(() => {});
    });

    it.each([
        ['consulta ordenada', false],
        ['sem o índice publicado', true]
    ])('vem do treino mais recente numa ficha com mais de 20 (%s)', async (_, indexMissing) => {
        getFirestoreDeps.mockResolvedValue(fakeDeps({ indexMissing }));
        const [exercise] = await loadExercises();
        expect(exercise.sets[0]).toMatchObject({ lastWeight: '40', weight: '40' });
    });
});
