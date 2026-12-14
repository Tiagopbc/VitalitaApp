/**
 * qstashSignature.js
 *
 * Verificação do cabeçalho `Upstash-Signature` nas chamadas que o QStash faz
 * às nossas funções. Prova que a requisição saiu do QStash da nossa conta, para
 * o destino que nós publicamos, com exatamente o corpo que publicamos.
 *
 * A assinatura é um JWT HS256 assinado com a signing key da conta (a atual ou,
 * durante uma rotação, a próxima). Conferimos:
 *   - assinatura e validade (`exp`/`nbf`), com emissor `Upstash`;
 *   - `sub` igual à URL publicada — sem isso, uma assinatura feita para outro
 *     endpoint da mesma conta seria aceita aqui;
 *   - `body` igual ao SHA-256 (base64url) do corpo CRU recebido (o corpo
 *     re-serializado pode não bater byte a byte com o que o QStash assinou).
 *
 * É o mesmo algoritmo do `Receiver` do `@upstash/qstash` (conferido na 2.13.0),
 * escrito com o `jose` que o projeto já usa para o ID token do Firebase. O SDK
 * traria uma segunda cópia do `jose` (ele fixa a 5) só para isto.
 */
import crypto from 'node:crypto';
import { jwtVerify } from 'jose';

// Folga para diferença de relógio entre a Vercel e o QStash.
const CLOCK_TOLERANCE_SECONDS = 5;

function sha256Base64url(body) {
    return crypto.createHash('sha256').update(body).digest('base64url');
}

async function verifyWithKey(signature, key) {
    const { payload } = await jwtVerify(signature, new TextEncoder().encode(key), {
        issuer: 'Upstash',
        algorithms: ['HS256'],
        clockTolerance: CLOCK_TOLERANCE_SECONDS
    });
    return payload;
}

/**
 * Lê o corpo cru da requisição.
 *
 * Tem que ser por `data`/`end`, não por `for await (const chunk of req)`. O
 * launcher Node da Vercel (`@vercel/node`, `addHelpers`) lê o corpo inteiro
 * antes do handler e o devolve num PassThrough religado só em `req.read` e nos
 * eventos `data`/`end`; o stream original já terminou. O iterador assíncrono
 * olha o estado do stream original e devolve corpo vazio — a assinatura nunca
 * batia e o push de descanso parou em 14/12/2026 (#245). A Vercel também não
 * respeita `config.api.bodyParser` fora do Next.js.
 * @returns {Promise<Buffer>}
 */
export function readRawBody(req) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        req.on('data', (chunk) => {
            chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
        });
        req.on('end', () => resolve(Buffer.concat(chunks)));
        req.on('error', reject);
    });
}

/**
 * Confere a assinatura do QStash.
 * @param {object} params
 * @param {string|string[]|undefined} params.signature valor do cabeçalho `upstash-signature`
 * @param {Buffer|string} params.body corpo cru
 * @param {string} params.url URL exata publicada no QStash
 * @param {string[]} params.signingKeys chave atual e próxima (vazias são ignoradas)
 * @returns {Promise<{ ok: true } | { ok: false, reason: string }>}
 */
export async function verifyQstashSignature({ signature, body, url, signingKeys }) {
    if (typeof signature !== 'string' || !signature) {
        return { ok: false, reason: 'missing_signature' };
    }
    if (!url) return { ok: false, reason: 'missing_url' };

    const keys = signingKeys.filter(Boolean);
    let payload = null;
    for (const key of keys) {
        try {
            payload = await verifyWithKey(signature, key);
            break;
        } catch {
            // tenta a próxima chave (rotação em andamento)
        }
    }
    if (!payload) return { ok: false, reason: 'invalid_signature' };

    if (payload.sub !== url) return { ok: false, reason: 'invalid_subject' };

    if (typeof payload.body !== 'string') return { ok: false, reason: 'invalid_body_claim' };
    const expected = payload.body.replace(/=+$/, '');
    if (expected !== sha256Base64url(body)) return { ok: false, reason: 'body_mismatch' };

    return { ok: true };
}
