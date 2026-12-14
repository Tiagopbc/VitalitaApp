/**
 * pushEndpoint.js
 *
 * Lista de serviços de push aceitos como destino da notificação de descanso.
 *
 * O `endpoint` da inscrição vem do cliente e o servidor faz um POST nele
 * (`web-push.sendNotification`). Sem esta checagem, qualquer conta logada
 * agendava o servidor da Vercel para chamar uma URL HTTPS qualquer — um SSRF
 * limitado, mas que usa a nossa infraestrutura e a nossa VAPID. Os navegadores
 * só emitem endpoints destes provedores.
 */
const ALLOWED_PUSH_HOSTS = [
    'fcm.googleapis.com',         // Chrome, Android, Opera, Samsung Internet
    'android.googleapis.com',     // inscrições antigas do Chrome (GCM)
    'push.services.mozilla.com',  // Firefox (updates.push.services.mozilla.com)
    'push.apple.com',             // Safari e PWA no iOS (web.push.apple.com)
    'notify.windows.com'          // Edge (*.notify.windows.com)
];

export function isAllowedPushEndpoint(endpoint) {
    if (typeof endpoint !== 'string') return false;
    let url;
    try {
        url = new URL(endpoint);
    } catch {
        return false;
    }
    if (url.protocol !== 'https:' || url.port || url.username || url.password) return false;
    const host = url.hostname.toLowerCase();
    return ALLOWED_PUSH_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

/**
 * URL que o schedule publica no QStash e que o send confere no `sub` da
 * assinatura. As duas pontas precisam montá-la igual, byte a byte.
 */
export function restPushTargetUrl(baseUrl) {
    return `${String(baseUrl).replace(/\/+$/, '')}/api/send-rest-push`;
}
