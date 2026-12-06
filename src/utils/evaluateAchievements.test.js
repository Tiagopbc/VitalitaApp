import { describe, expect, it } from 'vitest';
import { calculateStats, evaluateAchievements, evaluateHistory } from './evaluateAchievements';

function session(date, exercises) {
    return { completedAt: new Date(date), exercises };
}

function exercise(name, weight) {
    return { name, sets: [{ weight, reps: 10, completed: true }] };
}

const catalog = [
    { id: 'pr_50', type: 'prs_count', target: 50 },
    { id: 'ex_10', type: 'distinct_exercises', target: 10 }
];

describe('calculateStats', () => {
    it('trata grafias diferentes do mesmo exercício como um só', () => {
        const stats = calculateStats([
            session('2026-07-01T10:00:00.000Z', [exercise('Leg Press 45°', '200')]),
            session('2026-07-02T10:00:00.000Z', [exercise('leg press 45', '180')])
        ]);

        expect(stats.distinctExercises).toBe(1);
        expect(stats.prsCount).toBe(1);
        expect(stats.exerciseMaxes).toEqual({ 'Leg Press 45°': 200 });
    });

    it('conta como PR quando a marca sobe, mesmo com outra grafia', () => {
        const stats = calculateStats([
            session('2026-07-01T10:00:00.000Z', [exercise('leg press 45', '180')]),
            session('2026-07-02T10:00:00.000Z', [exercise('Leg Press 45°', '200')])
        ]);

        expect(stats.prsCount).toBe(2);
        expect(stats.exerciseMaxes).toEqual({ 'Leg Press 45°': 200 });
    });
});

describe('evaluateHistory', () => {
    it('não desbloqueia conquistas com PRs duplicados por grafia', () => {
        const history = evaluateHistory([
            session('2026-07-01T10:00:00.000Z', [exercise('Leg Press 45°', '200')]),
            session('2026-07-02T10:00:00.000Z', [exercise('leg press 45', '180')])
        ], [{ id: 'pr_2', type: 'prs_count', target: 2 }]);

        expect(history.pr_2).toBeUndefined();
    });

    it('registra a data da sessão em que a sequência de dias foi atingida', () => {
        const history = evaluateHistory([
            session('2026-07-03T09:00:00', [exercise('Supino', 40)]),
            session('2026-07-01T09:00:00', [exercise('Supino', 40)]),
            session('2026-07-01T18:00:00', [exercise('Supino', 40)]),
            session('2026-07-02T09:00:00', [exercise('Supino', 40)])
        ], [{ id: 'streak_3', type: 'streak_days', target: 3 }]);

        expect(history.streak_3.unlockedAt).toBe(new Date('2026-07-03T09:00:00').toISOString());
    });

    it('mede os 7 dias e o ano a partir de cada sessão', () => {
        const history = evaluateHistory([
            session('2025-12-30T09:00:00', [exercise('Supino', 40)]),
            session('2026-01-02T09:00:00', [exercise('Supino', 40)]),
            session('2026-01-20T09:00:00', [exercise('Supino', 40)])
        ], [
            { id: 'week_2', type: 'workouts_last_7_days', target: 2 },
            { id: 'year_2', type: 'workouts_current_year', target: 2 }
        ]);

        expect(history.week_2.unlockedAt).toBe(new Date('2026-01-02T09:00:00').toISOString());
        // A virada de ano zera a contagem anual.
        expect(history.year_2.unlockedAt).toBe(new Date('2026-01-20T09:00:00').toISOString());
    });
});

describe('calculateStats: volume e sequência', () => {
    it('soma só séries feitas e aceita o formato legado', () => {
        const stats = calculateStats([
            { completedAt: new Date('2026-07-01T09:00:00'), exercises: [
                { name: 'Supino', sets: [{ weight: 50, reps: 10 }, { weight: 60, reps: 8, completed: false }] }
            ] },
            { completedAt: new Date('2026-07-02T09:00:00'), results: { Remada: { weight: 40, reps: 12 } } }
        ]);

        expect(stats.totalSets).toBe(2);
        expect(stats.totalReps).toBe(22);
        expect(stats.totalTonnageKg).toBe(50 * 10 + 40 * 12);
        expect(stats.currentStreakDays).toBe(2);
        expect(stats.distinctExercises).toBe(2);
    });
});

describe('evaluateAchievements', () => {
    it('mantém desbloqueada a conquista já registrada, mesmo com valor menor', () => {
        const [prAchievement] = evaluateAchievements(
            catalog,
            { prsCount: 47, distinctExercises: 3 },
            { pr_50: { unlockedAt: '2026-05-01T00:00:00.000Z' } }
        );

        expect(prAchievement.isUnlocked).toBe(true);
        expect(prAchievement.unlockedAt).toBe('2026-05-01T00:00:00.000Z');
        // Barra cheia: a medalha já foi ganha.
        expect(prAchievement.progressRatio).toBe(1);
        expect(prAchievement.progressText).toBe('50 / 50');
    });

    it('mantém bloqueada a conquista que nunca foi atingida', () => {
        const [, variety] = evaluateAchievements(
            catalog,
            { prsCount: 47, distinctExercises: 3 },
            {}
        );

        expect(variety.isUnlocked).toBe(false);
        expect(variety.progressText).toBe('3 / 10');
    });
});
