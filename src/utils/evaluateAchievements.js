
// evaluateAchievements.js

import { createExerciseMaxTracker, normalizeExerciseName } from './exerciseName';
import { toDate } from './firestoreDate';
import { achievementsCatalog } from '../data/achievementsCatalog';

/**
 * Conquista já registrada em `unlockedMap` continua desbloqueada mesmo que o
 * valor atual fique abaixo do alvo — a normalização de nomes de exercício pode
 * derrubar `prsCount`/`distinctExercises`, e o usuário não perde o que ganhou.
 */
export function evaluateAchievements(catalog, stats, unlockedMap = {}) {
    return catalog.map((a) => {
        const value = getValue(a.type, stats);
        const wasUnlocked = Boolean(unlockedMap[a.id]);
        const isUnlocked = value >= a.target || wasUnlocked;

        const unlockedAt =
            unlockedMap[a.id]?.unlockedAt ??
            (isUnlocked ? new Date().toISOString() : null);

        // Desbloqueada => barra cheia, ainda que o valor recalculado tenha caído.
        const progressValue = isUnlocked ? a.target : value;

        return {
            ...a,
            value,
            isUnlocked,
            unlockedAt,
            progressValue,
            progressRatio: Math.min(1, progressValue / a.target),
            progressText: format(a, progressValue)
        };
    });
}

function getValue(type, stats) {
    switch (type) {
        case "total_workouts": return stats.totalWorkouts || 0;
        case "streak_days": return stats.currentStreakDays || 0;
        case "workouts_last_7_days": return stats.workoutsLast7Days || 0;
        case "total_tonnage": return stats.totalTonnageKg || 0;
        case "total_sets": return stats.totalSets || 0;
        case "total_reps": return stats.totalReps || 0;
        case "prs_count": return stats.prsCount || 0;
        case "distinct_exercises": return stats.distinctExercises || 0;
        case "workouts_current_year": return stats.workoutsCurrentYear || 0;
        default: return 0;
    }
}

function format(a, value) {
    if (a.format === "kg_to_tons") {
        return `${(value / 1000).toFixed(1)} / ${(a.target / 1000)} t`;
    }
    return `${Math.min(value, a.target)} / ${a.target}`;
}

function getSessionDate(session) {
    const raw = session?.completedAt || session?.completedAtClient || session?.date || session?.createdAt || session?.timestamp;
    // Fallback é new Date(0), não null: estas datas entram direto em ordenação
    // e comparação de streak, onde null quebraria a conta.
    return toDate(raw) || new Date(0);
}

const DAY_MS = 24 * 60 * 60 * 1000;

function sortByDateAsc(sessions) {
    return [...sessions].sort((a, b) => getSessionDate(a) - getSessionDate(b));
}

function startOfDay(date) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
}

/**
 * Acumulador compartilhado por `calculateStats` e `evaluateHistory`: totais,
 * volume, PRs, exercícios distintos e streak, alimentado sessão a sessão em
 * ordem cronológica. As janelas que dependem de referência (7 dias e ano)
 * ficam com quem chama, porque cada função mede a partir de um ponto diferente.
 */
function createStatsAccumulator() {
    const exerciseMaxTracker = createExerciseMaxTracker();
    const distinctExercises = new Set();
    const totals = { totalWorkouts: 0, totalTonnageKg: 0, totalSets: 0, totalReps: 0, prsCount: 0 };
    let currentStreak = 0;
    let lastDate = null;

    function processExercise(name, data) {
        // Grafias diferentes do mesmo exercício compartilham a chave canônica.
        const key = normalizeExerciseName(name);
        if (!key) return;
        distinctExercises.add(key);

        // Estrutura nova é array de séries; a legada, um objeto único {weight, reps}.
        const sets = Array.isArray(data) ? data : [data];
        let sessionMaxWeight = 0;
        sets.forEach((set) => {
            const w = Number(set.weight) || 0;
            const r = Number(set.reps) || 0;
            const isCompleted = set.completed !== false; // indefinido conta como feita
            if (isCompleted && w > 0 && r > 0) {
                totals.totalSets++;
                totals.totalReps += r;
                totals.totalTonnageKg += w * r;
                if (w > sessionMaxWeight) sessionMaxWeight = w;
            }
        });

        // A primeira vez no exercício também conta como recorde.
        if (exerciseMaxTracker.record(name, sessionMaxWeight)) {
            totals.prsCount++;
        }
    }

    function updateStreak(date) {
        if (!lastDate) {
            currentStreak = 1;
        } else {
            // Vários treinos no mesmo dia não mexem na sequência; dia seguinte
            // soma um; intervalo maior recomeça.
            const diffDays = (startOfDay(date) - startOfDay(lastDate)) / DAY_MS;
            if (diffDays === 1) currentStreak++;
            else if (diffDays !== 0) currentStreak = 1;
        }
        lastDate = date;
    }

    return {
        add(session, date) {
            totals.totalWorkouts++;
            updateStreak(date);

            const exercises = session.results || session.exercises || []; // layout novo/legado
            if (Array.isArray(exercises)) {
                exercises.forEach((ex) => processExercise(ex.name, ex.sets || ex));
            } else if (typeof exercises === 'object') {
                Object.entries(exercises).forEach(([name, data]) => processExercise(name, data));
            }
        },
        snapshot() {
            return {
                ...totals,
                currentStreakDays: currentStreak,
                distinctExercises: distinctExercises.size,
            };
        },
        exerciseMaxes() {
            return exerciseMaxTracker.toObject();
        },
    };
}

/**
 * Calcula estatísticas do usuário a partir do histórico de sessões.
 * @param {Array} sessions - Sessões de treino em qualquer ordem (ordenadas internamente).
 * @returns {Object} stats para evaluateAchievements
 */
export function calculateStats(sessions) {
    if (!sessions || sessions.length === 0) {
        return {
            totalWorkouts: 0,
            currentStreakDays: 0,
            workoutsLast7Days: 0,
            workoutsCurrentYear: 0,
            totalTonnageKg: 0,
            totalSets: 0,
            totalReps: 0,
            prsCount: 0,
            distinctExercises: 0
        };
    }

    // Janelas medidas a partir de agora.
    const now = new Date();
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(now.getDate() - 7);
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    const acc = createStatsAccumulator();
    let workoutsLast7Days = 0;
    let workoutsCurrentYear = 0;

    sortByDateAsc(sessions).forEach((session) => {
        const date = getSessionDate(session);
        if (date >= oneWeekAgo) workoutsLast7Days++;
        if (date >= startOfYear) workoutsCurrentYear++;
        acc.add(session, date);
    });

    return {
        ...acc.snapshot(),
        workoutsLast7Days,
        workoutsCurrentYear,
        exerciseMaxes: acc.exerciseMaxes()
    };
}

/**
 * Reproduz o histórico para achar a data exata em que cada conquista foi desbloqueada.
 * @param {Array} sessions
 * @param {Array} catalog
 * @returns {Object} mapa { [id]: { unlockedAt: ISOString, value: number } }
 */
export function evaluateHistory(sessions, catalog) {
    if (!sessions || sessions.length === 0) return {};

    const unlockedMap = {};
    const acc = createStatsAccumulator();

    // Janelas medidas a partir de cada sessão: os 7 dias que terminam nela
    // e o ano dela.
    let window7Days = [];
    let currentYear = null;
    let workoutsInYear = 0;

    sortByDateAsc(sessions).forEach((session) => {
        const date = getSessionDate(session);
        const timestamp = date.getTime();

        window7Days.push(timestamp);
        window7Days = window7Days.filter((t) => (timestamp - t) <= 7 * DAY_MS);

        if (currentYear !== date.getFullYear()) {
            currentYear = date.getFullYear();
            workoutsInYear = 0;
        }
        workoutsInYear++;

        acc.add(session, date);
        const stats = {
            ...acc.snapshot(),
            workoutsLast7Days: window7Days.length,
            workoutsCurrentYear: workoutsInYear,
        };

        catalog.forEach((ach) => {
            if (unlockedMap[ach.id]) return;
            if (getValue(ach.type, stats) >= ach.target) {
                unlockedMap[ach.id] = { unlockedAt: date.toISOString(), value: ach.target };
            }
        });
    });

    return unlockedMap;
}

/**
 * Checks if new achievements were unlocked by the current session.
 * @param {string} userId 
 * @param {Object} currentSessionData 
 * @param {Object} workoutServiceInstance 
 * @returns {Promise<Array>} Newly unlocked achievements array
 */
export async function checkNewAchievements(userId, currentSessionData, workoutServiceInstance) {
    if (!userId || !workoutServiceInstance) return [];

    try {
        // 1. Janela recente limitada, para a avaliação pós-treino ser rápida.
        const allSessions = await workoutServiceInstance.getRecentSessions(userId, 300);

        // 2. Filter out the current session to get "Previous State"
        // We identify current session by ID or exact timestamp
        const currentId = currentSessionData.id;
        const currentTime = getSessionDate(currentSessionData).getTime();

        const previousSessions = allSessions.filter(s => {
            // Check ID if available
            if (s.id && currentId && s.id === currentId) return false;

            // Check Timestamp (if within 1s, assume same)
            const t = getSessionDate(s).getTime();
            if (Math.abs(t - currentTime) < 1000) return false;

            return true;
        });

        const historyWithCurrent = [...previousSessions, currentSessionData];

        // 3. Evaluate Both States
        const unlockedBefore = evaluateHistory(previousSessions, achievementsCatalog);
        const unlockedAfter = evaluateHistory(historyWithCurrent, achievementsCatalog);

        // 4. Diff
        const newUnlocks = [];
        Object.keys(unlockedAfter).forEach(id => {
            if (!unlockedBefore[id]) {
                const achievementDef = achievementsCatalog.find(a => a.id === id);
                if (achievementDef) {
                    newUnlocks.push({ ...achievementDef, ...unlockedAfter[id] });
                }
            }
        });

        return newUnlocks;

    } catch (e) {
        console.error("Error checking new achievements:", e);
        return [];
    }
}
