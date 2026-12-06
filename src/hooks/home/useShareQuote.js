/**
 * useShareQuote.js
 * Compartilhar o "pensamento do dia" como imagem, a partir do canvas oculto do
 * ShareableQuoteCard. O fluxo de compartilhamento é o de `useCanvasShare`.
 */
import { notify } from '../../utils/notifyStore';
import { useCanvasShare } from '../sharing/useCanvasShare';

export function useShareQuote(dailyQuote) {
    const { canvasRef, sharing, share } = useCanvasShare({ onError: notify.error });

    const shareQuote = () => share({
        fileName: 'pensamento_do_dia.jpg',
        title: 'Pensamento do Dia',
        text: dailyQuote,
        downloadPrefix: 'pensamento'
    });

    return { shareQuoteRef: canvasRef, sharingQuote: sharing, shareQuote };
}
