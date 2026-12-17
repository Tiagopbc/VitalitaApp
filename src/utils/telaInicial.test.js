import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// A tela de "Carregando..." do index.html aparece antes do React e usa cores
// em linha. O texto dela precisa de contraste 4,5 para 1 com o fundo (WCAG AA).
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const inicio = html.indexOf('id="initial-loader"');
const tela = html.slice(inicio, html.indexOf('<style>', inicio));

function luminancia(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
        .map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; })
        .reduce((acc, v, i) => acc + v * [0.2126, 0.7152, 0.0722][i], 0);
}
const contraste = (a, b) => {
    const [claro, escuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
    return (claro + 0.05) / (escuro + 0.05);
};

describe('tela inicial (index.html)', () => {
    it('acha o fundo e os textos da tela', () => {
        expect(inicio).toBeGreaterThan(-1);
        expect(tela.match(/background:\s*#[0-9a-f]{6}/i)).not.toBeNull();
        expect(tela.match(/(?<![-\w])color:\s*#[0-9a-f]{6}/gi).length).toBeGreaterThan(1);
    });

    it('dá a todo texto contraste de 4,5 para 1 com o fundo', () => {
        const fundo = tela.match(/background:\s*(#[0-9a-f]{6})/i)[1];
        const cores = [...new Set(tela.match(/(?<![-\w])color:\s*#[0-9a-f]{6}/gi).map((c) => c.slice(-7)))];
        const fracos = cores
            .map((cor) => [cor, contraste(cor, fundo)])
            .filter(([, razao]) => razao < 4.5)
            .map(([cor, razao]) => `${cor} ${razao.toFixed(2)}`);
        expect(fracos).toEqual([]);
    });
});
