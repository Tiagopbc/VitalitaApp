import { describe, expect, it } from 'vitest';
import { computeSessionEvolution } from './sessionEvolution';

const exercise = (name, ...weights) => ({
    name,
    sets: weights.map(weight => ({ weight, reps: '10', completed: true }))
});
const session = (...exercises) => ({ exercises });

describe('computeSessionEvolution', () => {
    it('separa recorde de aumento em relação à última vez', () => {
        const previous = [
            session(exercise('Remada', '60'), exercise('Supino', '70')),
            session(exercise('Remada', '55'), exercise('Supino', '80'))
        ];
        expect(computeSessionEvolution([exercise('Supino', '75'), exercise('Remada', '60', '65')], previous)).toEqual([
            { name: 'Remada', weight: 65, increase: 5, isRecord: true },
            { name: 'Supino', weight: 75, increase: 5, isRecord: false }
        ]);
    });

    it('compara com a última vez do exercício, mesmo que não tenha sido no último treino', () => {
        const previous = [session(exercise('Agachamento', '100')), session(exercise('Remada', '60'))];
        expect(computeSessionEvolution([exercise('Remada', '62,5')], previous))
            .toEqual([{ name: 'Remada', weight: 62.5, increase: 2.5, isRecord: true }]);
    });

    it('ignora carga igual, menor, estreia e série não concluída', () => {
        const previous = [session(exercise('Supino', '80'), exercise('Remada', '60'), exercise('Rosca', '20'))];
        const current = [
            exercise('Supino', '80'),
            exercise('Remada', '50'),
            exercise('Leg press', '200'),
            { name: 'Rosca', sets: [{ weight: '30', reps: '10', completed: false }, { weight: '20', reps: '10', completed: true }] }
        ];
        expect(computeSessionEvolution(current, previous)).toEqual([]);
    });

    it('não conta como feita a série anterior que ficou sem concluir', () => {
        const previous = [session({ name: 'Rosca', sets: [{ weight: '30', completed: false }, { weight: '20', completed: true }] })];
        expect(computeSessionEvolution([exercise('Rosca', '22')], previous)[0]).toMatchObject({ increase: 2, isRecord: true });
    });

    it('junta grafias do mesmo exercício e considera os degraus do drop set', () => {
        const previous = [session({ name: 'leg press 45', sets: [{ weight: '', completed: true, drops: [{ weight: '180' }, { weight: '140' }] }] })];
        expect(computeSessionEvolution([exercise('Leg Press 45°', '190')], previous))
            .toEqual([{ name: 'Leg Press 45°', weight: 190, increase: 10, isRecord: true }]);
    });

    it('lê os formatos antigos do histórico', () => {
        const previous = [
            { isCardio: true, results: {}, exercises: [] },
            { results: { Supino: { weight: 70, reps: 10 } } },
            { results: { Supino: [{ weight: 78, reps: 5 }] } }
        ];
        expect(computeSessionEvolution([exercise('Supino', '75')], previous))
            .toEqual([{ name: 'Supino', weight: 75, increase: 5, isRecord: false }]);
    });

    it('sem histórico carregado não mostra nada', () => {
        expect(computeSessionEvolution([exercise('Supino', '75')], null)).toEqual([]);
        expect(computeSessionEvolution([exercise('Supino', '75')], [])).toEqual([]);
    });
});
