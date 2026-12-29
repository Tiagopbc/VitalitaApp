import { describe, expect, it } from 'vitest';
import { summarizeMissingSets } from './missingSets';

const exercise = (name, ...done) => ({ id: name, name, sets: done.map(completed => ({ completed })) });

describe('summarizeMissingSets', () => {
    it('lista só os exercícios incompletos, na ordem da ficha', () => {
        const summary = summarizeMissingSets([
            exercise('Supino', true, true, false),
            exercise('Remada', true, true),
            exercise('Rosca', false, true, false, false),
            exercise('Tríceps', false, false),
            exercise('Prancha', false)
        ]);

        expect(summary.total).toBe(12);
        expect(summary.missing).toBe(7);
        expect(summary.exercises.map(({ name, label }) => [name, label])).toEqual([
            ['Supino', 'série 3'],
            ['Rosca', 'séries 1, 3 e 4'],
            ['Tríceps', 'todas as 2 séries'],
            ['Prancha', 'série 1']
        ]);
    });

    it('não acusa falta em treino completo, sem exercício ou com exercício sem série', () => {
        expect(summarizeMissingSets([exercise('Supino', true)])).toEqual({ total: 1, missing: 0, exercises: [] });
        expect(summarizeMissingSets([])).toEqual({ total: 0, missing: 0, exercises: [] });
        expect(summarizeMissingSets([{ id: 'a', name: 'Vazio' }]).missing).toBe(0);
    });
});
