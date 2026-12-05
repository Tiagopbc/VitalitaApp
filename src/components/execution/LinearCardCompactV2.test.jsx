import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { LinearCardCompactV2 } from './LinearCardCompactV2';

const base = {
    exerciseId: 'e1', setId: 's1', exerciseName: 'Graviton, pegada pronada', method: 'Convencional',
    repsGoal: '8', currentSet: 3, totalSets: 5, completedSets: [true, true, false, false, false],
    weight: '67.5', actualReps: '8', drops: [], onCompleteSet: vi.fn(), onUpdateNotes: vi.fn(),
    onUpdateSetMultiple: vi.fn(), onToggleWeightMode: vi.fn(), onValidationError: vi.fn(),
};

describe('LinearCardCompactV2 — cabeçalho com mostrador', () => {
    it('resume série da vez e meta numa linha, sem pílulas de série', () => {
        render(<LinearCardCompactV2 {...base} />);
        expect(screen.getByTestId('set-summary')).toHaveTextContent('Série 3 de 5 · meta 8 reps');
        expect(screen.getAllByTestId('set-arc')).toHaveLength(5);
        expect(screen.queryByText('5 Séries')).not.toBeInTheDocument();
        expect(screen.queryByText('2 / 5')).not.toBeInTheDocument();
    });

    it('nome em caixa normal', () => {
        render(<LinearCardCompactV2 {...base} />);
        expect(screen.getByRole('heading', { name: 'Graviton, pegada pronada' }).className).not.toMatch(/\buppercase\b/);
    });

    it('avisa quando todas as séries foram feitas', () => {
        render(<LinearCardCompactV2 {...base} completedSets={[true, true, true, true, true]} currentSet={5} />);
        expect(screen.getByTestId('set-summary')).toHaveTextContent('5 de 5 séries feitas');
    });
});
