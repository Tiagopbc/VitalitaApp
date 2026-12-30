// Toda URL que a Vercel gera para um deploy, de preview ou de produção, termina assim.
// O domínio do app (vitalita.vercel.app) não.
const DEPLOY_HOST_SUFFIX = '-tiago-cavalcantis-projects.vercel.app';

export function getAppCheckRuntimeConfig({
    siteKey,
    isProduction = false,
    hostname = '',
    debugMode = false,
    hasWindow = typeof window !== 'undefined'
} = {}) {
    const normalizedSiteKey = typeof siteKey === 'string' ? siteKey.trim() : '';
    const debugEnabled = !isProduction && String(debugMode).toLowerCase() === 'true';

    // O reCAPTCHA recusa essas URLs: lá o token nunca sai e cada visita só geraria um
    // alerta falso no Sentry. O ambiente não basta para saber: um deploy de produção
    // também abre pela URL própria, com `production`.
    const isDeployUrl = hostname.endsWith(DEPLOY_HOST_SUFFIX);

    return {
        enabled: hasWindow && !isDeployUrl && Boolean(normalizedSiteKey) && (isProduction || debugEnabled),
        debugEnabled,
        siteKey: normalizedSiteKey
    };
}
