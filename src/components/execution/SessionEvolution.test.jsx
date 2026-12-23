import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SessionEvolution } from './SessionEvolution';

const item = (name, isRecord = false, increase = 2.5) => ({ name, weight: 62.5, increase, isRecord });

describe('SessionEvolution', () => {
    it('conta só os recordes no título e marca cada um', () => {
        render(<SessionEvolution evolution={[item('Remada', true, 5), item('Supino', true), item('Rosca')]} />);
        expect(screen.getByRole('heading')).toHaveTextContent('2 recordes hoje');
        const rows = screen.getAllByRole('listitem');
        expect(rows[0]).toHaveTextContent('Remada');
        expect(rows[0]).toHaveTextContent('recorde');
        expect(rows[0]).toHaveTextContent('62,5 kg');
        expect(rows[0]).toHaveTextContent('+5 kg');
        expect(rows[2]).not.toHaveTextContent('recorde');
    });

    it('sem recorde, fala em carga maior', () => {
        render(<SessionEvolution evolution={[item('Rosca')]} />);
        expect(screen.getByRole('heading')).toHaveTextContent('Carga maior em 1 exercício');
    });

    it('resume o que passa de três linhas', () => {
        render(<SessionEvolution evolution={['A', 'B', 'C', 'D', 'E'].map(n => item(n))} />);
        expect(screen.getAllByRole('listitem')).toHaveLength(3);
        expect(screen.getByText('e mais 2 exercícios com carga maior')).toBeInTheDocument();
    });

    it('some quando nada subiu', () => {
        const { container } = render(<SessionEvolution evolution={[]} />);
        expect(container).toBeEmptyDOMElement();
    });
});
