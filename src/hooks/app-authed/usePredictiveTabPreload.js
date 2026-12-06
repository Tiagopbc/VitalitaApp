import { useEffect } from 'react';
import { getTabFromPath, predictLikelyNextTab } from './tabNavigation';

/**
 * Pré-carrega, em tempo ocioso, o chunk da aba que o usuário provavelmente
 * abre a seguir. Não faz nada com economia de dados ou rede 2G.
 */
export function usePredictiveTabPreload({ userId, pathname, isTrainer, preloadersByTab }) {
    useEffect(() => {
        if (!userId || typeof window === 'undefined' || typeof navigator === 'undefined') return undefined;

        const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
        const saveData = Boolean(connection?.saveData);
        const slowNetwork = typeof connection?.effectiveType === 'string' && /(slow-2g|2g)/i.test(connection.effectiveType);
        if (saveData || slowNetwork) return undefined;

        const predictedTab = predictLikelyNextTab(getTabFromPath(pathname), isTrainer);
        const preload = predictedTab ? preloadersByTab[predictedTab] : null;
        if (!preload) return undefined;

        let cancelled = false;
        const warmup = () => {
            if (cancelled) return;
            preload().catch(() => undefined);
        };

        if ('requestIdleCallback' in window) {
            const idleId = window.requestIdleCallback(warmup, { timeout: 1800 });
            return () => {
                cancelled = true;
                window.cancelIdleCallback(idleId);
            };
        }

        const timeoutId = window.setTimeout(warmup, 900);
        return () => {
            cancelled = true;
            window.clearTimeout(timeoutId);
        };
    }, [userId, pathname, isTrainer, preloadersByTab]);
}
