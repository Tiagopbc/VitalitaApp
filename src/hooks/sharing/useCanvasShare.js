import { useRef, useState } from 'react';
import { canvasToJpegBlob } from '../../utils/shareWorkoutImage';
import { waitWithTimeout } from '../../utils/waitWithTimeout';

/**
 * Compartilha como JPEG o que está desenhado num canvas oculto (os cards de
 * `components/sharing/`): espera o render e as fontes, tenta a Web Share API
 * com arquivo e, se ela não existir ou falhar, baixa a imagem. Cancelar a
 * folha de compartilhamento não é erro.
 *
 * `onError(mensagem)` recebe as mensagens para o usuário; cada tela decide
 * como mostrá-las.
 */
export function useCanvasShare({ onError }) {
    const canvasRef = useRef(null);
    const [sharing, setSharing] = useState(false);

    const share = async ({ fileName, title, text, downloadPrefix }) => {
        if (sharing) return;
        if (!canvasRef.current) {
            onError("Card de compartilhamento indisponível.");
            return;
        }

        // A API de arquivos exige contexto seguro (HTTPS ou localhost).
        if (!window.isSecureContext) {
            onError("O compartilhamento requer conexão segura. Use HTTPS ou localhost.");
            return;
        }

        setSharing(true);
        try {
            // Espera o render e as fontes, com teto para não travar.
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            if (document.fonts && document.fonts.ready) {
                await waitWithTimeout(document.fonts.ready, 2000);
            }

            const blob = await canvasToJpegBlob(canvasRef.current, 0.88);
            const file = new File([blob], fileName, { type: 'image/jpeg' });

            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                try {
                    await navigator.share({ title, text, files: [file] });
                    return;
                } catch (err) {
                    if (err?.name === 'AbortError') return;
                    console.warn('Share failed, falling back to download:', err);
                }
            }

            const blobUrl = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.download = `${downloadPrefix}_${new Date().toISOString().slice(0, 10)}.jpg`;
            link.href = blobUrl;
            link.click();
            URL.revokeObjectURL(blobUrl);
        } catch (err) {
            console.error("Error sharing:", err);
            onError("Erro ao gerar imagem de compartilhamento.");
        } finally {
            setSharing(false);
        }
    };

    return { canvasRef, sharing, share };
}
