/**
 * missingSets.js
 * Séries da ficha que ainda não foram concluídas, por exercício, para a
 * confirmação de finalizar o treino dizer o que falta.
 */

/**
 * @returns {{ total: number, missing: number,
 *             exercises: Array<{ key: string, name: string, label: string }> }}
 *          `exercises` só traz quem tem série faltando, na ordem da ficha.
 */
export function summarizeMissingSets(exercises) {
    const summary = { total: 0, missing: 0, exercises: [] };

    (exercises || []).forEach((exercise, index) => {
        const sets = exercise?.sets || [];
        const pending = sets.flatMap((set, setIndex) => (set?.completed ? [] : [setIndex + 1]));

        summary.total += sets.length;
        summary.missing += pending.length;
        if (pending.length === 0) return;

        summary.exercises.push({
            key: exercise.id || String(index),
            name: exercise.name || 'Exercício sem nome',
            label: pendingLabel(pending, sets.length)
        });
    });

    return summary;
}

function pendingLabel(pending, total) {
    if (pending.length === 1) return `série ${pending[0]}`;
    if (pending.length === total) return `todas as ${total} séries`;
    return `séries ${pending.slice(0, -1).join(', ')} e ${pending[pending.length - 1]}`;
}
