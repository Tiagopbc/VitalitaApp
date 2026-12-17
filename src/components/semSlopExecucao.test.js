import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Polimento de 17/12/2026 (telas de execução e cartão de conquista): rótulo em
// caixa alta com tracking, segundo destaque (roxo), degradê de matiz, brilho
// borrado e vidro foram tirados. Este teste impede que voltem.
const raiz = path.dirname(fileURLToPath(import.meta.url));
const ler = (rel) => fs.readFileSync(path.join(raiz, rel), 'utf8');

const TELAS = [
    'execution/ExerciseSetCard.jsx',
    'execution/ExecutionProgressCard.jsx',
    'execution/GroupRoundNotice.jsx',
    'execution/FocusModeNav.jsx',
    'achievements/VitalitaGlassCard.jsx',
    'achievements/AchievementUnlockedModal.jsx',
];

describe('execução e conquista sem sinais de slop', () => {
    it.each(TELAS)('%s não usa rótulo em caixa alta', (arquivo) => {
        expect(ler(arquivo)).not.toMatch(/(?<![\w-])uppercase(?![\w-])/);
    });

    it('card de série não tem segundo destaque (roxo) nem transition-all', () => {
        const src = ler('execution/ExerciseSetCard.jsx');
        expect(src).not.toMatch(/purple/);
        expect(src).not.toMatch(/transition-all/);
    });

    it('card de progresso é superfície do app, sem blur de vidro', () => {
        expect(ler('execution/ExecutionProgressCard.jsx')).not.toMatch(/backdrop-blur|shadow-xl/);
    });

    it('botão de compartilhar do treino não usa degradê de matiz', () => {
        expect(ler('execution/WorkoutFinishModal.jsx')).not.toMatch(/bg-gradient-to-/);
    });

    it('cartão de conquista: título sólido, sem brilho borrado, vidro nem drop-shadow', () => {
        const src = ler('achievements/VitalitaGlassCard.jsx');
        expect(src).not.toMatch(/bg-clip-text|text-transparent|gradientText/);
        expect(src).not.toMatch(/blur-\[|backdrop-blur|drop-shadow|glowBlob|hover:rotate/);
    });

    it('texto de compartilhamento da conquista sem exclamação nem emoji', () => {
        const src = ler('achievements/AchievementUnlockedModal.jsx');
        expect(src).not.toMatch(/Desbloqueada!|🏆/);
    });
});
