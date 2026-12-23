/**
 * sessionEvolution.js
 * O que evoluiu no treino que acabou de terminar: recordes de carga e quanto
 * subiu em relação à última vez de cada exercício. Função pura, sem rede.
 *
 * Exercício feito pela primeira vez fica de fora: sem carga anterior não há
 * o que comparar, e chamar toda estreia de recorde tiraria o valor da palavra.
 */
import { normalizeExerciseName } from './exerciseName';
import { parseDecimal } from './strengthMath';

// Séries antigas do histórico não têm `completed`; só `false` quer dizer não feita.
function topWeight(exercise) {
    const sets = Array.isArray(exercise?.sets) ? exercise.sets : [exercise];
    return sets
        .filter(set => set && set.completed !== false)
        .flatMap(set => [set, ...(Array.isArray(set.drops) ? set.drops : [])])
        .reduce((max, { weight }) => Math.max(max, parseDecimal(weight)), 0);
}

/** Maior carga por exercício, com a grafia do nome normalizada. */
function topWeightsByExercise(exercises) {
    // Sessões antigas guardam os exercícios num objeto { nome: dados }.
    const list = Array.isArray(exercises)
        ? exercises
        : Object.entries(exercises || {}).map(([name, data]) => (
            Array.isArray(data) ? { name, sets: data } : { ...data, name }
        ));

    const tops = new Map();
    for (const exercise of list) {
        const key = normalizeExerciseName(exercise?.name);
        const weight = topWeight(exercise);
        if (!key || weight <= 0) continue;
        if (weight > (tops.get(key)?.weight ?? 0)) tops.set(key, { name: exercise.name, weight });
    }
    return tops;
}

/**
 * @param {Array} exercises - exercícios do treino que terminou
 * @param {Array} previousSessions - sessões anteriores, da mais nova para a
 *   mais antiga, sem a que terminou agora
 * @returns {Array<{ name: string, weight: number, increase: number, isRecord: boolean }>}
 *   só o que subiu de carga; recordes primeiro, depois o maior aumento
 */
export function computeSessionEvolution(exercises, previousSessions) {
    if (!Array.isArray(previousSessions)) return [];

    const history = previousSessions.map(session => topWeightsByExercise(session?.results || session?.exercises));

    return [...topWeightsByExercise(exercises)]
        .map(([key, { name, weight }]) => {
            const previous = history.filter(tops => tops.has(key)).map(tops => tops.get(key).weight);
            if (previous.length === 0) return null;
            return {
                name,
                weight,
                increase: weight - previous[0],
                isRecord: weight > Math.max(...previous)
            };
        })
        .filter(item => item && item.increase > 0)
        .sort((a, b) => (b.isRecord - a.isRecord) || (b.increase - a.increase));
}
