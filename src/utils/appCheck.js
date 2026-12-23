export function getAppCheckRuntimeConfig({
    siteKey,
    isProduction = false,
    environment = '',
    debugMode = false,
    hasWindow = typeof window !== 'undefined'
} = {}) {
    const normalizedSiteKey = typeof siteKey === 'string' ? siteKey.trim() : '';
    const debugEnabled = !isProduction && String(debugMode).toLowerCase() === 'true';

    // O reCAPTCHA recusa o domínio de cada preview da Vercel: lá o token nunca sai
    // e cada visita só geraria um alerta falso no Sentry.
    const isPreview = environment === 'preview';

    return {
        enabled: hasWindow && !isPreview && Boolean(normalizedSiteKey) && (isProduction || debugEnabled),
        debugEnabled,
        siteKey: normalizedSiteKey
    };
}
