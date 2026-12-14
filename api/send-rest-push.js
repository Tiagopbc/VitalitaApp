/**
 * /api/send-rest-push
 * Chamado pelo QStash na hora agendada; envia o Web Push da notificação
 * de descanso concluído.
 *
 * Autenticado pela assinatura do QStash (`Upstash-Signature`): só passa uma
 * chamada que saiu do QStash da nossa conta, publicada para esta URL e com
 * este corpo exato. Até 12/2026 a prova era um segredo no corpo; se vazasse,
 * qualquer um disparava push. As mensagens agendadas antes da troca também
 * chegam assinadas (o QStash assina na entrega), então não há transição.
 */
import * as webPushModule from 'web-push';
import { isAllowedPushEndpoint, restPushTargetUrl } from './_lib/pushEndpoint.js';
import { readRawBody, verifyQstashSignature } from './_lib/qstashSignature.js';

// O web-push 3 (CommonJS) só expõe as funções pelo `default`; o 4 (ESM) só
// pelos exports com nome. Assim a função roda com os dois — com
// `import webpush from 'web-push'`, o 4 derrubava a função antes da 1ª linha.
const webpush = webPushModule.default ?? webPushModule;

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'method_not_allowed' });
    }

    const {
        VAPID_PUBLIC_KEY: publicKey,
        VAPID_PRIVATE_KEY: privateKey,
        VAPID_SUBJECT: subject,
        QSTASH_CURRENT_SIGNING_KEY: currentSigningKey,
        QSTASH_NEXT_SIGNING_KEY: nextSigningKey,
        VITALITA_BASE_URL: baseUrl
    } = process.env;

    if (!publicKey || !privateKey || !currentSigningKey || !baseUrl) {
        return res.status(503).json({ error: 'push_not_configured' });
    }

    // A assinatura cobre o corpo cru: nada de `req.body` aqui.
    const rawBody = await readRawBody(req);
    const verification = await verifyQstashSignature({
        signature: req.headers?.['upstash-signature'],
        body: rawBody,
        url: restPushTargetUrl(baseUrl),
        signingKeys: [currentSigningKey, nextSigningKey]
    });
    if (!verification.ok) {
        // Só o motivo; nunca a assinatura nem o corpo.
        console.warn('qstash_signature_rejected', { reason: verification.reason });
        return res.status(401).json({ error: 'unauthorized' });
    }

    let subscription;
    try {
        ({ subscription } = JSON.parse(rawBody.toString('utf8')));
    } catch {
        return res.status(400).json({ error: 'invalid_body' });
    }
    // Segunda barreira: mensagens já agendadas antes da checagem no schedule.
    if (!isAllowedPushEndpoint(subscription?.endpoint)) {
        return res.status(400).json({ error: 'invalid_subscription' });
    }

    webpush.setVapidDetails(subject || 'mailto:contato@vitalita.app', publicKey, privateKey);

    const payload = JSON.stringify({
        title: 'Vitalità',
        body: 'Descanso concluído. Hora da próxima série! 💪',
        url: '/'
    });

    // Os três desfechos respondem 200 ou 502 ao QStash, e o log de requisições
    // da Vercel não mostra o corpo. Sem estas linhas, "push entregue ao serviço"
    // e "inscrição expirada" são indistinguíveis. Só o host do serviço de push,
    // nunca o endpoint inteiro (ele identifica o aparelho).
    const pushHost = new URL(subscription.endpoint).hostname;
    try {
        const result = await webpush.sendNotification(subscription, payload, { TTL: 120, urgency: 'high' });
        console.info('rest_push_sent', { pushHost, statusCode: result?.statusCode });
        return res.status(200).json({ ok: true });
    } catch (err) {
        // 404/410: assinatura expirou/foi revogada — sucesso do ponto de vista
        // do QStash (não adianta reentregar).
        if (err?.statusCode === 404 || err?.statusCode === 410) {
            console.warn('rest_push_subscription_expired', { pushHost, statusCode: err.statusCode });
            return res.status(200).json({ ok: false, expired: true });
        }
        console.error('rest_push_send_failed', { pushHost, statusCode: err?.statusCode });
        return res.status(502).json({ error: 'push_send_failed' });
    }
}
