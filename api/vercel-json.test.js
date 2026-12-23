import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// O login com Google usa o authDomain no próprio domínio do app (#149): a
// Vercel repassa /__/auth/* ao handler do Firebase. Este teste lê o
// vercel.json como dado e segura as duas condições para isso funcionar.
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(fs.readFileSync(path.join(raiz, 'vercel.json'), 'utf8'));

// As fontes do vercel.json usam a sintaxe do path-to-regexp; as daqui são
// grupos simples, que valem como RegExp ancorada.
const casa = (source, caminho) => new RegExp(`^${source}$`).test(caminho);

function primeiroRewrite(caminho) {
    return config.rewrites.find((r) => casa(r.source, caminho));
}

function valoresDoCabecalho(caminho, chave) {
    return config.headers
        .filter((regra) => casa(regra.source, caminho))
        .flatMap((regra) => regra.headers)
        .filter((h) => h.key === chave)
        .map((h) => h.value);
}

describe('vercel.json: login com Google no próprio domínio (#149)', () => {
    it('repassa /__/auth/* ao handler do Firebase antes do catch-all do app', () => {
        for (const caminho of ['/__/auth/handler', '/__/auth/iframe', '/__/auth/handler.js']) {
            const rewrite = primeiroRewrite(caminho);
            expect(rewrite?.destination, caminho).toBe('https://app-treino-17bbf.firebaseapp.com/__/auth/$1');
        }
    });

    it('o resto do app continua caindo no index.html', () => {
        expect(primeiroRewrite('/history').destination).toBe('/index.html');
        expect(primeiroRewrite('/').destination).toBe('/index.html');
    });

    // O SDK carrega /__/auth/iframe num iframe oculto do próprio app; com
    // DENY nem a mesma origem consegue emoldurá-lo e o login quebra.
    it('libera iframe só da mesma origem em /__/auth/* e mantém DENY no resto', () => {
        expect(valoresDoCabecalho('/__/auth/iframe', 'X-Frame-Options')).toEqual(['SAMEORIGIN']);
        expect(valoresDoCabecalho('/__/auth/handler', 'X-Frame-Options')).toEqual(['SAMEORIGIN']);
        expect(valoresDoCabecalho('/', 'X-Frame-Options')).toEqual(['DENY']);
        expect(valoresDoCabecalho('/history', 'X-Frame-Options')).toEqual(['DENY']);
    });

    it('os demais cabeçalhos de segurança valem também para /__/auth/*', () => {
        for (const chave of ['X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy', 'Strict-Transport-Security']) {
            expect(valoresDoCabecalho('/__/auth/handler', chave), chave).toHaveLength(1);
            expect(valoresDoCabecalho('/history', chave), chave).toHaveLength(1);
        }
    });
});

describe('vercel.json: CSP', () => {
    const [csp] = valoresDoCabecalho('/history', 'Content-Security-Policy');
    const diretivas = Object.fromEntries(
        csp.split(';').map((d) => d.trim().split(/\s+/)).map(([nome, ...fontes]) => [nome, fontes])
    );

    it('bloqueia moldura, <base>, <object> e tudo que não foi liberado', () => {
        expect(diretivas['frame-ancestors']).toEqual(["'none'"]);
        expect(diretivas['object-src']).toEqual(["'none'"]);
        expect(diretivas['base-uri']).toEqual(["'self'"]);
        expect(diretivas['form-action']).toEqual(["'self'"]);
        expect(diretivas['default-src']).toEqual(["'self'"]);
    });

    // Script inline ou eval liberado anula a proteção contra XSS.
    it('não libera script inline, eval nem origem genérica', () => {
        for (const fonte of ["'unsafe-inline'", "'unsafe-eval'", 'data:', 'blob:', 'https:', '*']) {
            expect(diretivas['script-src'], fonte).not.toContain(fonte);
        }
        for (const fonte of ['https:', '*', 'https://*.googleapis.com']) {
            expect(diretivas['connect-src'], fonte).not.toContain(fonte);
        }
    });

    // Cada origem foi vista carregando no app; tirar uma quebra o recurso ao
    // lado só em produção, porque o Vite não aplica o vercel.json.
    it.each([
        ['login com Google (gapi)', 'script-src', 'https://apis.google.com'],
        ['login com Google (iframe no próprio domínio)', 'frame-src', "'self'"],
        ['login com Google (authDomain de preview e de volta atrás)', 'frame-src', 'https://app-treino-17bbf.firebaseapp.com'],
        ['login (API)', 'connect-src', 'https://identitytoolkit.googleapis.com'],
        ['renovação da sessão', 'connect-src', 'https://securetoken.googleapis.com'],
        ['Firestore', 'connect-src', 'https://firestore.googleapis.com'],
        ['App Check (reCAPTCHA)', 'script-src', 'https://www.google.com/recaptcha/'],
        ['App Check (reCAPTCHA)', 'script-src', 'https://www.gstatic.com/recaptcha/'],
        ['App Check (reCAPTCHA)', 'frame-src', 'https://www.google.com/recaptcha/'],
        ['App Check (reCAPTCHA)', 'connect-src', 'https://www.google.com/recaptcha/'],
        ['App Check (troca do token)', 'connect-src', 'https://content-firebaseappcheck.googleapis.com'],
        ['Sentry de preview (host do DSN)', 'connect-src', 'https://o4511733806792704.ingest.us.sentry.io'],
        ['compartilhar conquista (fetch do PNG gerado)', 'connect-src', 'data:'],
        ['confete do fim do treino (worker)', 'worker-src', 'blob:']
    ])('libera %s em %s: %s', (_recurso, diretiva, fonte) => {
        expect(diretivas[diretiva]).toContain(fonte);
    });

    it('o index.html não tem script inline, que a CSP bloquearia', () => {
        const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
        const scripts = html.match(/<script\b[^>]*>/g);
        expect(scripts.length).toBeGreaterThan(0);
        for (const tag of scripts) expect(tag).toMatch(/\ssrc=/);
        expect(html).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);
    });

    // O SDK emoldura o iframe do handler no próprio app, e a página é do
    // Firebase, com scripts dela.
    it('não aplica a CSP em /__/auth/*', () => {
        expect(valoresDoCabecalho('/__/auth/iframe', 'Content-Security-Policy')).toEqual([]);
    });
});

// O service worker do PWA responde toda navegação com o index.html
// (navigateFallback). Sem excluir /__/auth/, a janela do login e o iframe do
// Firebase recebem o app no lugar do handler, antes de a requisição chegar
// ao rewrite acima — e o login com Google quebra para quem já tem o PWA.
describe('vite.config.js: service worker não intercepta /__/auth/ (#149)', () => {
    const vite = fs.readFileSync(path.join(raiz, 'vite.config.js'), 'utf8');
    const lista = vite.match(/navigateFallbackDenylist:\s*\[([^\]]*)\]/);

    it('declara uma lista de exclusão no fallback de navegação', () => {
        expect(lista, 'navigateFallbackDenylist ausente no bloco workbox').not.toBeNull();
    });

    it('a lista exclui as rotas do Firebase Auth e deixa as do app no fallback', () => {
        const padroes = [...lista[1].matchAll(/\/((?:\\\/|[^/])+)\/([a-z]*)/g)].map(([, corpo, flags]) => new RegExp(corpo, flags));
        const excluida = (caminho) => padroes.some((re) => re.test(caminho));
        expect(excluida('/__/auth/handler')).toBe(true);
        expect(excluida('/__/auth/iframe')).toBe(true);
        expect(excluida('/')).toBe(false);
        expect(excluida('/history')).toBe(false);
        expect(excluida('/workout/abc')).toBe(false);
    });
});

