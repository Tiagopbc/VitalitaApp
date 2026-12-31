/**
 * useElementHeight.js
 * Altura em px de um elemento, atualizada quando ela muda (texto que quebra
 * linha, rotação da tela, fonte do sistema). Devolve [ref, altura].
 */
import { useLayoutEffect, useRef, useState } from 'react';

export function useElementHeight() {
    const ref = useRef(null);
    const [height, setHeight] = useState(0);

    useLayoutEffect(() => {
        const el = ref.current;
        // Sem ResizeObserver (jsdom), fica a altura zero.
        if (!el || typeof ResizeObserver === 'undefined') return undefined;
        const observer = new ResizeObserver(() => setHeight(el.offsetHeight));
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    return [ref, height];
}
