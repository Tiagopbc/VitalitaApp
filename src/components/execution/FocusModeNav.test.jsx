import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { FocusModeNav } from './FocusModeNav';
import { SESSION_SYNC_STATES } from '../../services/sessions/sessionRecoveryService';

describe('FocusModeNav', () => {
    const baseProps = {
        currentExerciseIndex: 1,
        totalExercises: 3,
        onPrev: vi.fn(),
        onNext: vi.fn(),
        syncStatus: SESSION_SYNC_STATES.saved
    };

    it('shows the current position', () => {
        render(<FocusModeNav {...baseProps} />);
        expect(screen.getByText('2 de 3')).toBeInTheDocument();
    });

    it('omits the group badge for an ungrouped exercise', () => {
        render(<FocusModeNav {...baseProps} groupLabel={null} />);
        expect(screen.queryByText(/Alterna/i)).not.toBeInTheDocument();
    });

    it('shows the group badge when the exercise belongs to a group', () => {
        render(<FocusModeNav {...baseProps} groupLabel="Alterna em dupla" />);
        expect(screen.getByText('Alterna em dupla')).toBeInTheDocument();
    });

    it('disables Anterior on the first exercise', () => {
        render(<FocusModeNav {...baseProps} currentExerciseIndex={0} />);
        expect(screen.getByRole('button', { name: /Anterior/i })).toBeDisabled();
    });

    it('disables Próximo on the last exercise', () => {
        render(<FocusModeNav {...baseProps} currentExerciseIndex={2} />);
        expect(screen.getByRole('button', { name: /Próximo/i })).toBeDisabled();
    });

    it('shows the sync status label', () => {
        render(<FocusModeNav {...baseProps} syncStatus={SESSION_SYNC_STATES.saved} />);
        expect(screen.getByRole('status', { name: 'Salvo agora' })).toBeInTheDocument();
    });

    // O cancelar subiu para a ExecutionTopBar em 05/12/2026.
    it('não tem botão de cancelar treino', () => {
        render(<FocusModeNav {...baseProps} />);
        expect(screen.queryByRole('button', { name: 'Cancelar treino' })).not.toBeInTheDocument();
    });
});
