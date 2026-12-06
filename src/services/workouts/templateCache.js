// Cache em memória da lista de fichas do usuário logado.
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutos

let templatesCache = {
    userId: null,
    data: null,
    timestamp: 0
};

export function getCachedTemplates(userId, now = Date.now()) {
    if (
        templatesCache.userId === userId &&
        templatesCache.data &&
        (now - templatesCache.timestamp < CACHE_DURATION)
    ) {
        return templatesCache.data;
    }
    return null;
}

export function setCachedTemplates(userId, data, timestamp = Date.now()) {
    templatesCache = { userId, data, timestamp };
}

export function clearTemplatesCache() {
    templatesCache = { userId: null, data: null, timestamp: 0 };
}
