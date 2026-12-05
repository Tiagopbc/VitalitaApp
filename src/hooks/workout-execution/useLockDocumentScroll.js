import { useEffect } from 'react';

/**
 * Trava a rolagem do documento enquanto `active` for verdadeiro.
 *
 * Usado no Modo Foco, cuja página já tem a altura exata da tela: mesmo sem
 * sobra, o WebKit do iPhone ainda arrasta o documento no "elástico" e o
 * `AppAuthed` envolve tudo em `min-h-screen`, que soma os safe-area insets do
 * `body` e deixa uma rolagem fantasma. A classe `scroll-locked` (index.css)
 * zera os dois no `<html>`/`<body>`; a rolagem que sobra é a da ficha.
 */
export function useLockDocumentScroll(active) {
    useEffect(() => {
        if (!active) return undefined;
        const root = document.documentElement;
        root.classList.add('scroll-locked');
        // Quem entra no Foco já rolado no modo normal ficaria preso no meio.
        if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
        return () => root.classList.remove('scroll-locked');
    }, [active]);
}
