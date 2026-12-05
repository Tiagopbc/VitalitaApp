import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { WeeklySummaryCard } from './WeeklySummaryCard';
import { getStreakTier } from './streakTiers';

// Semana de segunda 30/11/2026 a domingo 06/12/2026; hoje é sábado, 05/12.
const today = new Date(2026, 11, 5, 16, 0);
const week = (trainedIdx) => Array.from({ length: 7 }, (_, i) => ({
    dateNumber: new Date(2026, 10, 30 + i).getDate(),
    fullDate: new Date(2026, 10, 30 + i),
    trained: trainedIdx.includes(i),
    isRest: false,
}));

function renderCard(props = {}) {
    return render(
        <WeeklySummaryCard
            currentStreak={0}
            bestStreak={1}
            weeklyGoal={5}
            completedThisWeek={4}
            weekDays={week([0, 1, 2, 3])}
            today={today}
            onOpen={vi.fn()}
            {...props}
        />
    );
}

describe('WeeklySummaryCard', () => {
    it('mostra o mostrador com um arco por treino da meta', () => {
        renderCard();
        const segments = screen.getAllByTestId('dial-segment');
        expect(segments).toHaveLength(5);
        expect(segments.filter((s) => s.dataset.done === 'true')).toHaveLength(4);
        expect(screen.getByText('de 5')).toBeInTheDocument();
        expect(screen.getByText('Falta 1 treino até domingo.')).toBeInTheDocument();
    });

    it('marca os dias treinados', () => {
        renderCard();
        const days = screen.getAllByTestId('week-day');
        expect(days.filter((d) => d.dataset.trained === 'true')).toHaveLength(4);
    });

    it('avisa quando faltam mais treinos que dias', () => {
        renderCard({ completedThisWeek: 1, weekDays: week([0]) });
        expect(screen.getByText('Faltam 4 treinos e restam 2 dias.')).toBeInTheDocument();
    });

    it('não conta hoje como chance se já treinou hoje', () => {
        // Sábado: 3 de 5 com sábado incluído; só o domingo ainda conta.
        renderCard({ completedThisWeek: 3, weekDays: week([0, 1, 5]) });
        expect(screen.getByText('Faltam 2 treinos e resta 1 dia.')).toBeInTheDocument();
    });

    it('comemora a meta batida', () => {
        renderCard({ completedThisWeek: 5 });
        expect(screen.getByText('Meta batida. Bom trabalho.')).toBeInTheDocument();
    });

    it('mostra a classificação e o próximo nível na régua', () => {
        renderCard({ currentStreak: 5, bestStreak: 6 });
        expect(screen.getByText('Classificação: Prata')).toBeInTheDocument();
        expect(screen.getByText('Bata a meta 8 semanas seguidas para chegar ao Ouro')).toBeInTheDocument();
        const filled = screen.getAllByTestId('ruler-week').filter((w) => w.dataset.filled === 'true');
        expect(filled).toHaveLength(5);
        expect(screen.getByText('Sequência atual: 5 semanas · melhor: 6')).toBeInTheDocument();
    });

    it('abre o histórico ao tocar', () => {
        const onOpen = vi.fn();
        renderCard({ onOpen });
        fireEvent.click(screen.getByRole('button', { name: /Resumo da semana/ }));
        expect(onOpen).toHaveBeenCalled();
    });
});

describe('getStreakTier', () => {
    it('segue os limites 4, 8 e 12', () => {
        expect(getStreakTier(0).tier.name).toBe('Bronze');
        expect(getStreakTier(3).next.name).toBe('Prata');
        expect(getStreakTier(4).tier.name).toBe('Prata');
        expect(getStreakTier(8).tier.name).toBe('Ouro');
        expect(getStreakTier(12).tier.name).toBe('Diamante');
        expect(getStreakTier(20).next).toBeNull();
    });
});
