import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SuggestedWorkoutCard } from './SuggestedWorkoutCard';
import { DailyQuoteCard } from './DailyQuoteCard';
import { WeekGoalDial } from './WeekGoalDial';

vi.mock('../sharing/ShareableQuoteCard', () => ({ ShareableQuoteCard: () => null }));

// Polimento da Home (dezembro de 2026): espaçamento na grade de 4px, uma escala
// curta de tamanhos, peso até 600, rótulos legíveis e nome do treino inteiro.
// Estes testes travam o que o polimento corrigiu, para não voltar sem querer.
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ARQUIVOS = [
    'pages/HomeDashboard.jsx',
    'components/home/WeeklySummaryCard.jsx',
    'components/home/WeekGoalDial.jsx',
    'components/home/SuggestedWorkoutCard.jsx',
    'components/home/DailyQuoteCard.jsx',
];
const fontes = Object.fromEntries(ARQUIVOS.map((a) => [a, fs.readFileSync(path.join(raiz, a), 'utf8')]));
const cada = (fn) => Object.entries(fontes).flatMap(([arquivo, texto]) => fn(texto).map((achado) => `${arquivo}: ${achado}`));

describe('estilo da Home (fontes)', () => {
    it('mede espaçamento só em múltiplos de 4px', () => {
        // meio passo (mt-2.5, gap-3.5…) e valor arbitrário fora da grade; 0.5 (2px) vale como ajuste fino.
        const meioPasso = /(?<![\w:-])-?(?:p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|gap-x|gap-y|space-x|space-y)-[1-9]\d*\.5(?![\w.])/g;
        const arbitrario = /(?<![\w:-])-?(?:p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|w|h|size)-\[(\d+)px\]/g;
        const achados = cada((t) => [
            ...(t.match(meioPasso) ?? []),
            ...[...t.matchAll(arbitrario)].filter((m) => Number(m[1]) % 4 !== 0).map((m) => m[0]),
        ]);
        expect(achados).toEqual([]);
    });

    it('usa a escala de tamanhos do Tailwind, sem text-[Npx]', () => {
        expect(cada((t) => t.match(/text-\[\d+px\]/g) ?? [])).toEqual([]);
    });

    it('não usa peso 700 nem rótulo em slate-500', () => {
        expect(cada((t) => t.match(/(?<![\w-])font-bold(?![\w-])/g) ?? [])).toEqual([]);
        expect(cada((t) => t.match(/(?<![\w-])text-slate-500(?![\w-])/g) ?? [])).toEqual([]);
    });

    it('só pulsa o esqueleto quando o aparelho aceita animação', () => {
        expect(cada((t) => t.match(/(?<![\w:-])animate-pulse/g) ?? [])).toEqual([]);
    });

    it('deixa o ciano para o mostrador, a bolinha de hoje e o play', () => {
        const cardio = fontes['components/home/SuggestedWorkoutCard.jsx'];
        const frase = fontes['components/home/DailyQuoteCard.jsx'];
        expect(cardio).not.toMatch(/text-cyan-400/);
        expect(frase).not.toMatch(/text-cyan-400/);
    });

    it('usa as margens da Home sem somar o padding da página duas vezes', () => {
        expect(fontes['pages/HomeDashboard.jsx']).not.toMatch(/w-full px-4 lg:px-8 flex flex-col/);
    });
});

describe('nome do treino sugerido', () => {
    it('ocupa até duas linhas em vez de cortar com reticências', () => {
        render(
            <SuggestedWorkoutCard
                loading={false}
                workout={{ id: 't1', name: 'Treino A - Costas e bíceps', exercises: [{}, {}] }}
                onStart={vi.fn()}
                onCreate={vi.fn()}
                onAddCardio={vi.fn()}
            />
        );
        const nome = screen.getByRole('heading', { name: 'Treino A - Costas e bíceps' });
        expect(nome.className).toContain('line-clamp-2');
        expect(nome.className).not.toContain('truncate');
    });

    it('escreve "Criar treino" em minúscula', () => {
        render(
            <SuggestedWorkoutCard loading={false} workout={null} onStart={vi.fn()} onCreate={vi.fn()} onAddCardio={vi.fn()} />
        );
        expect(screen.getByRole('button', { name: 'Criar treino' })).toBeInTheDocument();
    });
});

describe('Compartilhar', () => {
    it('tem área de toque de 44px', () => {
        render(<DailyQuoteCard quote="Força e honra. — Maximus" userName="Tiago" sharing={false} onShare={vi.fn()} shareRef={null} />);
        expect(screen.getByRole('button', { name: 'Compartilhar' }).className).toContain('min-h-11');
    });
});

describe('mostrador da meta', () => {
    it('alinha os números em colunas fixas', () => {
        render(<WeekGoalDial completed={3} goal={4} />);
        expect(screen.getByText('3').className).toContain('tabular-nums');
        expect(screen.getByText('de 4').className).toContain('tabular-nums');
    });
});
