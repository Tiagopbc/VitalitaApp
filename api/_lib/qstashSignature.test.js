// @vitest-environment node
import { describe, it, expect } from 'vitest';
import crypto from 'node:crypto';
import { PassThrough, Readable } from 'node:stream';
import { SignJWT } from 'jose';
import { readRawBody, verifyQstashSignature } from './qstashSignature.js';

const ATUAL = 'sig_chave_atual_teste';
const PROXIMA = 'sig_chave_proxima_teste';
const URL_DESTINO = 'https://vitalita.example/api/send-rest-push';
const CORPO = '{"subscription":{"endpoint":"https://web.push.apple.com/abc"}}';

// Monta o JWT do jeito que o QStash monta (HS256, iss Upstash, sub = URL,
// body = SHA-256 base64url do corpo, válido por 5 min).
async function assinar({ chave = ATUAL, corpo = CORPO, url = URL_DESTINO, iss = 'Upstash', exp = '5m', hashComPadding = false } = {}) {
    let hash = crypto.createHash('sha256').update(corpo).digest('base64url');
    if (hashComPadding) hash += '=';
    return new SignJWT({ body: hash })
        .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
        .setIssuer(iss)
        .setSubject(url)
        .setIssuedAt()
        .setNotBefore('0s')
        .setExpirationTime(exp)
        .setJti(crypto.randomUUID())
        .sign(new TextEncoder().encode(chave));
}

const verificar = (signature, extra = {}) => verifyQstashSignature({
    signature,
    body: Buffer.from(CORPO),
    url: URL_DESTINO,
    signingKeys: [ATUAL, PROXIMA],
    ...extra
});

describe('verifyQstashSignature', () => {
    it('aceita assinatura válida com a chave atual', async () => {
        expect(await verificar(await assinar())).toEqual({ ok: true });
    });

    it('aceita assinatura com a próxima chave (rotação)', async () => {
        expect(await verificar(await assinar({ chave: PROXIMA }))).toEqual({ ok: true });
    });

    it('aceita o hash do corpo com padding base64', async () => {
        expect(await verificar(await assinar({ hashComPadding: true }))).toEqual({ ok: true });
    });

    it.each([
        ['sem cabeçalho', undefined, 'missing_signature'],
        ['cabeçalho repetido (array)', ['a', 'b'], 'missing_signature'],
        ['lixo no lugar do JWT', 'nao-e-jwt', 'invalid_signature']
    ])('recusa %s', async (_caso, signature, reason) => {
        expect(await verificar(signature)).toEqual({ ok: false, reason });
    });

    it('recusa assinatura feita com outra chave', async () => {
        expect(await verificar(await assinar({ chave: 'chave-de-outra-conta' })))
            .toEqual({ ok: false, reason: 'invalid_signature' });
    });

    it('recusa emissor diferente de Upstash', async () => {
        expect(await verificar(await assinar({ iss: 'Outro' })))
            .toEqual({ ok: false, reason: 'invalid_signature' });
    });

    it('recusa assinatura expirada', async () => {
        const vencida = await new SignJWT({ body: 'x' })
            .setProtectedHeader({ alg: 'HS256' })
            .setIssuer('Upstash')
            .setSubject(URL_DESTINO)
            .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
            .sign(new TextEncoder().encode(ATUAL));
        expect(await verificar(vencida)).toEqual({ ok: false, reason: 'invalid_signature' });
    });

    it('recusa assinatura feita para outro endpoint da conta', async () => {
        expect(await verificar(await assinar({ url: 'https://vitalita.example/api/outro' })))
            .toEqual({ ok: false, reason: 'invalid_subject' });
    });

    it('recusa corpo adulterado', async () => {
        const signature = await assinar();
        expect(await verificar(signature, { body: Buffer.from(CORPO.replace('apple', 'evil')) }))
            .toEqual({ ok: false, reason: 'body_mismatch' });
    });

    it('recusa quando não há chave configurada', async () => {
        expect(await verificar(await assinar(), { signingKeys: [undefined, ''] }))
            .toEqual({ ok: false, reason: 'invalid_signature' });
    });
});

// Reproduz o que o launcher Node da Vercel (@vercel/node, addHelpers →
// readBody/restoreBody) faz antes do handler: consome o stream original e
// religa só `read` e os eventos `data`/`end` num PassThrough com o corpo.
async function comoNaVercel(texto) {
    const req = Readable.from([Buffer.from(texto)]);
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const replica = new PassThrough();
    const on = replica.on.bind(replica);
    const originalOn = req.on.bind(req);
    req.read = replica.read.bind(replica);
    req.on = req.addListener = (nome, cb) => (nome === 'data' || nome === 'end' ? on(nome, cb) : originalOn(nome, cb));
    replica.write(Buffer.concat(chunks));
    replica.end();
    return req;
}

describe('readRawBody', () => {
    it('junta os pedaços do stream sem alterar os bytes', async () => {
        const corpo = await readRawBody(Readable.from([Buffer.from('{"a":'), '"ç"}']));
        expect(corpo.toString('utf8')).toBe('{"a":"ç"}');
    });

    // Regressão de 14/12/2026: lendo com `for await`, o corpo vinha vazio na
    // Vercel e toda entrega do QStash era recusada.
    it('lê o corpo depois que o launcher da Vercel já consumiu o stream', async () => {
        const corpo = await readRawBody(await comoNaVercel(CORPO));
        expect(corpo.toString('utf8')).toBe(CORPO);
    });
});
