import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { SetDial } from './SetDial';
import { TickRing } from './TickRing';

describe('SetDial', () => {
    it('um arco por série: feitas, a da vez e as que faltam', () => {
        render(<SetDial totalSets={5} completedSets={[true, true, false, false, false]} currentSet={3} />);
        const states = screen.getAllByTestId('set-arc').map((a) => a.dataset.state);
        expect(states).toEqual(['done', 'done', 'current', 'todo', 'todo']);
        expect(screen.getByText('3')).toBeInTheDocument();
    });

    it('mostra o check quando todas foram feitas', () => {
        render(<SetDial totalSets={2} completedSets={[true, true]} currentSet={2} />);
        expect(screen.queryByText('2')).not.toBeInTheDocument();
        expect(screen.getAllByTestId('set-arc').every((a) => a.dataset.state === 'done')).toBe(true);
    });
});

describe('TickRing', () => {
    const acesas = () => screen.getAllByTestId('tick').filter((t) => t.dataset.lit === 'true').length;

    it('tem 60 marcas e acende a fração que falta', () => {
        render(<TickRing fraction={0.5} />);
        expect(screen.getAllByTestId('tick')).toHaveLength(60);
        expect(acesas()).toBe(30);
    });

    it('apaga tudo no fim e acende tudo quando completo', () => {
        const { rerender } = render(<TickRing fraction={0} />);
        expect(acesas()).toBe(0);
        rerender(<TickRing fraction={0} complete />);
        expect(acesas()).toBe(60);
    });
});
