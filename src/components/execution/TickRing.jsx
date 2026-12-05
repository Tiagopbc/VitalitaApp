/**
 * TickRing.jsx
 * Anel de 60 marcas do timer de descanso, o mesmo anel da logo: as marcas
 * acesas são o tempo que falta e se apagam conforme o descanso passa (direção
 * de marca aprovada em 05/12/2026). A cada 5 marcas, uma mais longa.
 */
import React from 'react';

const SIZE = 256;
const TICKS = 60;
const OUTER = 120;

const GEOMETRY = Array.from({ length: TICKS }, (_, i) => {
    const angle = (i / TICKS) * 2 * Math.PI - Math.PI / 2;
    const inner = i % 5 === 0 ? 98 : 104;
    const c = SIZE / 2;
    return [
        c + inner * Math.cos(angle), c + inner * Math.sin(angle),
        c + OUTER * Math.cos(angle), c + OUTER * Math.sin(angle),
    ].map((v) => Number(v.toFixed(2)));
});

export function TickRing({ fraction, complete = false, children }) {
    const lit = complete ? TICKS : Math.ceil(Math.max(0, Math.min(1, fraction)) * TICKS);
    const litClass = complete ? 'stroke-emerald-400' : 'stroke-cyan-400';

    return (
        <div className="relative" style={{ width: SIZE, height: SIZE }}>
            <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
                {GEOMETRY.map(([x1, y1, x2, y2], i) => (
                    <line
                        key={i}
                        data-testid="tick"
                        data-lit={i < lit ? 'true' : 'false'}
                        x1={x1} y1={y1} x2={x2} y2={y2}
                        strokeWidth={i % 5 === 0 ? 4 : 3}
                        strokeLinecap="round"
                        className={`transition-colors duration-300 ${i < lit ? litClass : 'stroke-slate-700'}`}
                    />
                ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
        </div>
    );
}
