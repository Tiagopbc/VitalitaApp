import React, { createRef } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import { ShareableMindsetWorkoutCard } from './ShareableMindsetWorkoutCard';
import { formatVolume, splitQuote } from './mindsetWorkoutCardDraw';
import { MOTIVATIONAL_QUOTES } from '../../data/motivationalQuotes';

const session = { volumeLoad: 12480, templateName: 'Treino A - Costas e bíceps', duration: '58min', exercisesCount: 8 };
const quote = 'Não lamente o cansaço. Seja melhor. — Kratos';

function contextoGravador() {
    const chamadas = [];
    const gradiente = { addColorStop: vi.fn() };
    const ctx = new Proxy({ letterSpacing: '0px' }, {
        get(alvo, nome) {
            if (nome in alvo) return alvo[nome];
            if (nome === 'createLinearGradient' || nome === 'createRadialGradient') {
                return (...args) => { chamadas.push([nome, args]); return gradiente; };
            }
            // ~0,5 em por caractere, perto da média do Outfit/Inter.
            if (nome === 'measureText') {
                return (texto) => ({ width: texto.length * 0.5 * Number((/(\d+)px/.exec(alvo.font) || [0, 40])[1]) });
            }
            return (...args) => chamadas.push([nome, args]);
        },
        set(alvo, nome, valor) { alvo[nome] = valor; return true; },
    });
    return { ctx, chamadas };
}

describe('ShareableMindsetWorkoutCard', () => {
    let gravador;
    beforeEach(() => {
        gravador = contextoGravador();
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(gravador.ctx);
    });
    afterEach(() => vi.restoreAllMocks());

    const textos = () => gravador.chamadas.filter(([n]) => n === 'fillText').map(([, [t]]) => t);

    it('escreve a frase do dia, o autor e os números do treino', () => {
        render(<ShareableMindsetWorkoutCard ref={createRef()} session={session} quote={quote} userName="Tiago" />);
        const t = textos();
        expect(t.join(' ')).toContain('“Não lamente o cansaço. Seja melhor.”');
        expect(t).toEqual(expect.arrayContaining([
            'Vitalità', 'O PENSAMENTO DE HOJE', '— Kratos', 'E eu fiz a minha parte',
            'Treino A · Costas e bíceps', '58', '12,5 t', '8', 'Tiago', 'Feito com Vitalità',
        ]));
    });

    // A fonte da frase encolhe até caber: nenhuma frase da lista empurra os números para o rodapé.
    it.each(MOTIVATIONAL_QUOTES.map((q) => [q.slice(0, 40), q]))('cabe no card: %s', (_rotulo, frase) => {
        render(<ShareableMindsetWorkoutCard ref={createRef()} session={session} quote={frase} userName="Tiago" />);
        const y = gravador.chamadas.find(([n, [t]]) => n === 'fillText' && t === 'minutos')[1][2];
        expect(y).toBeLessThan(1920 - 150);
    });

    it('não desenha nada sem sessão', () => {
        const { container } = render(<ShareableMindsetWorkoutCard ref={createRef()} session={null} quote={quote} />);
        expect(container.querySelector('canvas')).toBeNull();
    });
});

describe('formatVolume', () => {
    it('usa kg abaixo de uma tonelada e t acima', () => {
        expect(formatVolume(850)).toBe('850 kg');
        expect(formatVolume(12480)).toBe('12,5 t');
        expect(formatVolume(123456)).toBe('123 t');
        expect(formatVolume(undefined)).toBe('0 kg');
    });
});

describe('splitQuote', () => {
    it('separa texto e autor pelo travessão', () => {
        expect(splitQuote(quote)).toEqual({ text: 'Não lamente o cansaço. Seja melhor.', author: 'Kratos' });
        expect(splitQuote('Sem autor')).toEqual({ text: 'Sem autor', author: '' });
    });
});
