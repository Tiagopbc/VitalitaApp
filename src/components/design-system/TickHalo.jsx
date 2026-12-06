/**
 * TickHalo.jsx
 * O anel de 60 marcas da logo como textura em volta dos mostradores (meta da
 * semana na Home, séries no Modo Foco). É gravura, não dado: as marcas não
 * acendem nem contam nada, só dão relevo ao mostrador (direção B de
 * profundidade, aprovada em 06/12/2026). Fica em `absolute`, centrado no pai,
 * e pode passar da caixa dele sem mexer no layout.
 */
import React from 'react';

export function TickHalo({ size, inner, outer }) {
    const c = size / 2;
    const ticks = Array.from({ length: 60 }, (_, i) => {
        const angle = (i / 60) * 2 * Math.PI - Math.PI / 2;
        const major = i % 5 === 0;
        const r1 = major ? inner - 2 : inner;
        return {
            major,
            x1: c + r1 * Math.cos(angle), y1: c + r1 * Math.sin(angle),
            x2: c + outer * Math.cos(angle), y2: c + outer * Math.sin(angle),
        };
    });

    return (
        <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        >
            {ticks.map((t, i) => (
                <line
                    key={i}
                    x1={t.x1.toFixed(2)} y1={t.y1.toFixed(2)} x2={t.x2.toFixed(2)} y2={t.y2.toFixed(2)}
                    strokeWidth={t.major ? 1.6 : 1.1}
                    strokeLinecap="round"
                    className={t.major ? 'stroke-blue-400/40' : 'stroke-blue-400/20'}
                />
            ))}
        </svg>
    );
}
