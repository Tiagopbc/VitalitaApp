import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { FinishWorkoutFooter } from './FinishWorkoutFooter';

// O FINALIZAR só vira o botão verde e cheio quando todas as séries estão
// feitas; antes disso é secundário, para não competir com o CONCLUIR SÉRIE.
describe('FinishWorkoutFooter', () => {
    it('fica secundário enquanto há séries por fazer', () => {
        render(<FinishWorkoutFooter saving={false} onFinish={vi.fn()} />);
        const button = screen.getByRole('button', { name: /Finalizar treino/i });
        expect(button.className).not.toMatch(/radial-gradient/);
    });

    it('vira a ação principal quando tudo foi feito', () => {
        render(<FinishWorkoutFooter saving={false} onFinish={vi.fn()} emphasized />);
        const button = screen.getByRole('button', { name: /Finalizar treino/i });
        expect(button.className).toMatch(/radial-gradient/);
    });
});
