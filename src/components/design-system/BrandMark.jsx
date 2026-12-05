/**
 * BrandMark.jsx
 * A marca do Vitalità em vetor: o "V" com o halter e, opcionalmente, o anel
 * de 60 marcas de relógio. Redesenhada em 05/12/2026 a partir da logo antiga
 * (um PNG gerado por IA, com neon, vidro e a marca d'água do Gemini), na
 * direção de marca aprovada pelo Tiago. O mesmo desenho gera os ícones do app
 * em `public/` (`logo.svg`, `pwa-*.png`, `apple-touch-icon.png`).
 *
 * `ring` liga o anel, que é o motivo do app (timer, séries, meta da semana).
 * Sem ele fica o monograma, para tamanhos pequenos, onde o anel vira ruído.
 *
 * O halter usa `currentColor`, para acompanhar a cor do texto em qualquer
 * tema; o V e as marcas acesas usam o ciano da marca.
 */
const TICKS = [[100.0, 18.0, 100.0, 5.0], [108.6, 18.4, 109.4, 10.5], [117.0, 19.8, 118.7, 12.0], [125.3, 22.0, 127.8, 14.4], [133.4, 25.1, 136.6, 17.8], [141.0, 29.0, 147.5, 17.7], [148.2, 33.7, 152.9, 27.2], [154.9, 39.1, 160.2, 33.1], [160.9, 45.1, 166.9, 39.8], [166.3, 51.8, 172.8, 47.1], [171.0, 59.0, 182.3, 52.5], [174.9, 66.6, 182.2, 63.4], [178.0, 74.7, 185.6, 72.2], [180.2, 83.0, 188.0, 81.3], [181.6, 91.4, 189.5, 90.6], [182.0, 100.0, 195.0, 100.0], [181.6, 108.6, 189.5, 109.4], [180.2, 117.0, 188.0, 118.7], [178.0, 125.3, 185.6, 127.8], [174.9, 133.4, 182.2, 136.6], [171.0, 141.0, 182.3, 147.5], [166.3, 148.2, 172.8, 152.9], [160.9, 154.9, 166.9, 160.2], [154.9, 160.9, 160.2, 166.9], [148.2, 166.3, 152.9, 172.8], [141.0, 171.0, 147.5, 182.3], [133.4, 174.9, 136.6, 182.2], [125.3, 178.0, 127.8, 185.6], [117.0, 180.2, 118.7, 188.0], [108.6, 181.6, 109.4, 189.5], [100.0, 182.0, 100.0, 195.0], [91.4, 181.6, 90.6, 189.5], [83.0, 180.2, 81.3, 188.0], [74.7, 178.0, 72.2, 185.6], [66.6, 174.9, 63.4, 182.2], [59.0, 171.0, 52.5, 182.3], [51.8, 166.3, 47.1, 172.8], [45.1, 160.9, 39.8, 166.9], [39.1, 154.9, 33.1, 160.2], [33.7, 148.2, 27.2, 152.9], [29.0, 141.0, 17.7, 147.5], [25.1, 133.4, 17.8, 136.6], [22.0, 125.3, 14.4, 127.8], [19.8, 117.0, 12.0, 118.7], [18.4, 108.6, 10.5, 109.4], [18.0, 100.0, 5.0, 100.0], [18.4, 91.4, 10.5, 90.6], [19.8, 83.0, 12.0, 81.3], [22.0, 74.7, 14.4, 72.2], [25.1, 66.6, 17.8, 63.4], [29.0, 59.0, 17.7, 52.5], [33.7, 51.8, 27.2, 47.1], [39.1, 45.1, 33.1, 39.8], [45.1, 39.1, 39.8, 33.1], [51.8, 33.7, 47.1, 27.2], [59.0, 29.0, 52.5, 17.7], [66.6, 25.1, 63.4, 17.8], [74.7, 22.0, 72.2, 14.4], [83.0, 19.8, 81.3, 12.0], [91.4, 18.4, 90.6, 10.5]];

export function BrandMark({ size = 32, ring = false, className = '', title }) {
    const decorative = !title;
    return (
        <svg
            viewBox="0 0 200 200"
            width={size}
            height={size}
            className={className}
            role={decorative ? undefined : 'img'}
            aria-hidden={decorative ? 'true' : undefined}
            aria-label={title}
        >
            {ring && TICKS.map(([x1, y1, x2, y2], i) => (
                <line
                    key={i}
                    x1={x1} y1={y1} x2={x2} y2={y2}
                    stroke={i < 45 ? '#22c9e8' : '#2a3f66'}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                />
            ))}
            <g fill="currentColor">
                <rect x="48" y="58" width="104" height="6" rx="3" />
                <rect x="50" y="48" width="9" height="26" rx="3" />
                <rect x="141" y="48" width="9" height="26" rx="3" />
                <rect x="61" y="52" width="6" height="18" rx="2" />
                <rect x="133" y="52" width="6" height="18" rx="2" />
            </g>
            <path d="M66 78H88L100 116L112 78H134L110 146H90Z" fill="#22c9e8" />
        </svg>
    );
}
