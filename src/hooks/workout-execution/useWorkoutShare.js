import { useEffect } from 'react';
import { preloadImage } from '../../utils/imagePreload';
import { loadShareableMindsetWorkoutCard, loadShareableWorkoutCard } from '../../components/execution/shareableWorkoutCardLoader';
import { useCanvasShare } from '../sharing/useCanvasShare';

const shareCardBgSrc = '/bg-share-dumbbells.jpg';

/**
 * Encapsula o compartilhamento do treino: estado `sharing`, ref do canvas do
 * card, warmup dos recursos pesados (chunk do card, html-to-image, imagens) e
 * o fluxo `handleShare` (o de `useCanvasShare`: Web Share API com fallback de download).
 */
export function useWorkoutShare({ templateName, setError }) {
    const { canvasRef: shareCardRef, sharing, share } = useCanvasShare({ onError: setError });

    // Aquece recursos de compartilhamento para evitar atraso no modal final.
    useEffect(() => {
        if (typeof window === 'undefined') return undefined;

        let cancelled = false;
        let idleId = null;
        let timerId = null;

        const warmupShareResources = () => {
            if (cancelled) return;
            Promise.allSettled([
                loadShareableWorkoutCard(),
                loadShareableMindsetWorkoutCard(),
                import('html-to-image'),
                preloadImage(shareCardBgSrc),
                preloadImage('/pwa-192x192.png')
            ]).catch(() => undefined);
        };

        if ('requestIdleCallback' in window) {
            idleId = window.requestIdleCallback(warmupShareResources, { timeout: 1800 });
        } else {
            timerId = window.setTimeout(warmupShareResources, 900);
        }

        return () => {
            cancelled = true;
            if (idleId !== null && 'cancelIdleCallback' in window) {
                window.cancelIdleCallback(idleId);
            }
            if (timerId !== null) {
                window.clearTimeout(timerId);
            }
        };
    }, []);

    const handleShare = () => share({
        fileName: 'treino_concluido.jpg',
        title: 'Treino Concluído!',
        text: `Acabei de completar o treino ${templateName || 'Personalizado'}! 💪`,
        downloadPrefix: 'treino'
    });

    return { sharing, shareCardRef, handleShare };
}
