// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import crypto from 'node:crypto';
import { PassThrough, Readable } from 'node:stream';
import { SignJWT } from 'jose';

vi.mock('web-push', () => ({
    default: {
        setVapidDetails: vi.fn(),
        sendNotification: vi.fn()
    }
}));

import handler from './send-rest-push';
import webpush from 'web-push';

const CHAVE_ATUAL = 'sig_atual_teste';
const BASE = 'https://vitalita.example';
const DESTINO = `${BASE}/api/send-rest-push`;
const assinatura = { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: 'p', auth: 'a' } };

function makeRes() {
    return {
        statusCode: null,
        body: null,
        status(code) { this.statusCode = code; return this; },
        json(payload) { this.body = payload; return this; }
    };
}

// Assina como o QStash: JWT HS256 sobre o SHA-256 do corpo cru.
async function assinar(corpo, { chave = CHAVE_ATUAL, url = DESTINO } = {}) {
    return new SignJWT({ body: crypto.createHash('sha256').update(corpo).digest('base64url') })
        .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
        .setIssuer('Upstash')
        .setSubject(url)
        .setIssuedAt()
        .setExpirationTime('5m')
        .sign(new TextEncoder().encode(chave));
}

// Requisição como a Vercel entrega com o body parser desligado: um stream.
function req(corpo, { metodo = 'POST', signature } = {}) {
    const texto = typeof corpo === 'string' ? corpo : JSON.stringify(corpo);
    const r = Readable.from([Buffer.from(texto)]);
    r.method = metodo;
    r.headers = signature === undefined ? {} : { 'upstash-signature': signature };
    return r;
}

// Como o launcher Node da Vercel entrega: o corpo já foi lido por ele e só
// `read` e os eventos `data`/`end` foram religados num PassThrough.
async function reqComoNaVercel(corpo) {
    const texto = JSON.stringify(corpo);
    const r = Readable.from([Buffer.from(texto)]);
    for await (const _ of r) { /* o launcher consome o stream original */ }
    const replica = new PassThrough();
    const on = replica.on.bind(replica);
    const originalOn = r.on.bind(r);
    r.read = replica.read.bind(replica);
    r.on = r.addListener = (nome, cb) => (nome === 'data' || nome === 'end' ? on(nome, cb) : originalOn(nome, cb));
    replica.end(Buffer.from(texto));
    r.method = 'POST';
    r.headers = { 'content-type': 'application/json', 'upstash-signature': await assinar(texto) };
    return r;
}

async function reqAssinada(corpo, opcoes) {
    const texto = typeof corpo === 'string' ? corpo : JSON.stringify(corpo);
    return req(texto, { signature: await assinar(texto, opcoes) });
}

describe('/api/send-rest-push', () => {
    beforeEach(() => {
        process.env.VAPID_PUBLIC_KEY = 'publica';
        process.env.VAPID_PRIVATE_KEY = 'privada';
        process.env.QSTASH_CURRENT_SIGNING_KEY = CHAVE_ATUAL;
        process.env.QSTASH_NEXT_SIGNING_KEY = 'sig_proxima_teste';
        process.env.VITALITA_BASE_URL = `${BASE}/`;
        webpush.sendNotification.mockResolvedValue({ statusCode: 201 });
        vi.spyOn(console, 'warn').mockImplementation(() => {});
    });

    afterEach(() => {
        vi.clearAllMocks();
        vi.restoreAllMocks();
        delete process.env.VAPID_PUBLIC_KEY;
        delete process.env.VAPID_PRIVATE_KEY;
        delete process.env.VAPID_SUBJECT;
        delete process.env.QSTASH_CURRENT_SIGNING_KEY;
        delete process.env.QSTASH_NEXT_SIGNING_KEY;
        delete process.env.VITALITA_BASE_URL;
    });

    // Com `for await` no stream, o corpo viria vazio nesse cenário e todo push
    // de descanso seria recusado.
    it('entrega quando o corpo chega pelo launcher da Vercel', async () => {
        const res = makeRes();
        await handler(await reqComoNaVercel({ subscription: assinatura }), res);
        expect(res.statusCode).toBe(200);
        expect(webpush.sendNotification).toHaveBeenCalledTimes(1);
    });

    it('rejeita métodos diferentes de POST', async () => {
        const res = makeRes();
        await handler(req({ subscription: assinatura }, { metodo: 'GET' }), res);
        expect(res.statusCode).toBe(405);
    });

    it.each(['VAPID_PRIVATE_KEY', 'QSTASH_CURRENT_SIGNING_KEY', 'VITALITA_BASE_URL'])(
        'responde 503 sem %s configurada',
        async (variavel) => {
            delete process.env[variavel];
            const res = makeRes();

            await handler(await reqAssinada({ subscription: assinatura }), res);

            expect(res.statusCode).toBe(503);
            expect(webpush.sendNotification).not.toHaveBeenCalled();
        }
    );

    it('aceita assinatura feita com a próxima chave (rotação no QStash)', async () => {
        const res = makeRes();
        await handler(await reqAssinada({ subscription: assinatura }, { chave: 'sig_proxima_teste' }), res);
        expect(res.statusCode).toBe(200);
    });

    // Só uma chamada assinada pelo QStash da nossa conta, para esta URL e com
    // este corpo, dispara a notificação.
    it('recusa chamada sem Upstash-Signature', async () => {
        const res = makeRes();
        await handler(req({ subscription: assinatura }), res);
        expect(res.statusCode).toBe(401);
        expect(webpush.sendNotification).not.toHaveBeenCalled();
    });

    it('recusa chamada com o segredo antigo no corpo e sem assinatura', async () => {
        const res = makeRes();
        await handler(req({ subscription: assinatura, secret: 'qualquer-segredo' }), res);
        expect(res.statusCode).toBe(401);
    });

    it('recusa assinatura de outra conta', async () => {
        const res = makeRes();
        await handler(await reqAssinada({ subscription: assinatura }, { chave: 'outra-conta' }), res);
        expect(res.statusCode).toBe(401);
        expect(webpush.sendNotification).not.toHaveBeenCalled();
    });

    it('recusa assinatura feita para outra URL', async () => {
        const res = makeRes();
        await handler(await reqAssinada({ subscription: assinatura }, { url: `${BASE}/api/outra` }), res);
        expect(res.statusCode).toBe(401);
    });

    it('recusa corpo trocado depois de assinado', async () => {
        const signature = await assinar(JSON.stringify({ subscription: assinatura }));
        const res = makeRes();

        await handler(req({ subscription: { ...assinatura, endpoint: 'https://web.push.apple.com/outro' } }, { signature }), res);

        expect(res.statusCode).toBe(401);
        expect(webpush.sendNotification).not.toHaveBeenCalled();
    });

    it('não registra a assinatura nem o corpo ao recusar', async () => {
        const res = makeRes();
        await handler(await reqAssinada({ subscription: assinatura }, { chave: 'outra-conta' }), res);
        expect(console.warn).toHaveBeenCalledWith('qstash_signature_rejected', { reason: 'invalid_signature' });
    });

    it('responde 400 a corpo assinado que não é JSON', async () => {
        const res = makeRes();
        await handler(await reqAssinada('não é json'), res);
        expect(res.statusCode).toBe(400);
    });

    it('recusa assinatura sem endpoint', async () => {
        const res = makeRes();

        await handler(await reqAssinada({ subscription: { keys: {} } }), res);

        expect(res.statusCode).toBe(400);
        expect(webpush.sendNotification).not.toHaveBeenCalled();
    });

    it('recusa endpoint fora dos serviços de push mesmo assinado', async () => {
        const res = makeRes();

        await handler(await reqAssinada({ subscription: { endpoint: 'https://atacante.example.com/hook', keys: { p256dh: 'p', auth: 'a' } } }), res);

        expect(res.statusCode).toBe(400);
        expect(webpush.sendNotification).not.toHaveBeenCalled();
    });

    // Mensagem agendada antes da troca: corpo com o campo `secret` antigo, mas
    // assinada pelo QStash na entrega. Tem que continuar chegando.
    it('entrega mensagem agendada antes da troca (corpo com o segredo antigo)', async () => {
        const res = makeRes();
        await handler(await reqAssinada({ subscription: assinatura, secret: 'segredo-antigo' }), res);
        expect(res.statusCode).toBe(200);
    });

    it('envia a notificação com TTL curto e urgência alta', async () => {
        const res = makeRes();

        await handler(await reqAssinada({ subscription: assinatura }), res);

        expect(res.statusCode).toBe(200);
        expect(res.body).toEqual({ ok: true });
        expect(webpush.setVapidDetails).toHaveBeenCalledWith('mailto:contato@vitalita.app', 'publica', 'privada');
        const [destino, payload, opcoes] = webpush.sendNotification.mock.calls[0];
        expect(destino).toEqual(assinatura);
        expect(JSON.parse(payload)).toMatchObject({ title: 'Vitalità', url: '/' });
        expect(opcoes).toEqual({ TTL: 120, urgency: 'high' });
    });

    it('registra o desfecho só com o host do serviço de push', async () => {
        const info = vi.spyOn(console, 'info').mockImplementation(() => {});
        const res = makeRes();

        await handler(await reqAssinada({ subscription: assinatura }), res);

        expect(info).toHaveBeenCalledWith('rest_push_sent', { pushHost: 'web.push.apple.com', statusCode: 201 });
    });

    it('registra inscrição expirada separado de envio aceito', async () => {
        webpush.sendNotification.mockRejectedValue({ statusCode: 410 });
        const res = makeRes();

        await handler(await reqAssinada({ subscription: assinatura }), res);

        expect(console.warn).toHaveBeenCalledWith('rest_push_subscription_expired', { pushHost: 'web.push.apple.com', statusCode: 410 });
    });

    it('usa o VAPID_SUBJECT quando configurado', async () => {
        process.env.VAPID_SUBJECT = 'mailto:outro@example.com';
        const res = makeRes();

        await handler(await reqAssinada({ subscription: assinatura }), res);

        expect(webpush.setVapidDetails).toHaveBeenCalledWith('mailto:outro@example.com', 'publica', 'privada');
    });

    // Assinatura expirada ou revogada: reentregar não adianta, então o QStash
    // precisa receber 2xx para parar de tentar.
    it.each([404, 410])('trata assinatura expirada (%i) como entregue', async (statusCode) => {
        webpush.sendNotification.mockRejectedValue({ statusCode });
        const res = makeRes();

        await handler(await reqAssinada({ subscription: assinatura }), res);

        expect(res.statusCode).toBe(200);
        expect(res.body).toEqual({ ok: false, expired: true });
    });

    it('responde 502 em outra falha de envio, para o QStash reentregar', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        webpush.sendNotification.mockRejectedValue({ statusCode: 500 });
        const res = makeRes();

        await handler(await reqAssinada({ subscription: assinatura }), res);

        expect(res.statusCode).toBe(502);
    });
});
