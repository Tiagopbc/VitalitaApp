/**
 * WeekGoalDial.jsx
 * Mostrador da meta semanal na home: um arco por treino da meta, aceso em
 * ciano quando feito. Mesma linguagem do anel de marcas da logo (direção de
 * marca aprovada em 05/12/2026).
 */
import React from 'react';
import { TickHalo } from '../design-system/TickHalo';

const SIZE = 96;
const RADIUS = 39;
const STROKE = 8;
const GAP_DEG = 14;

function arcPath(startDeg, endDeg) {
    const c = SIZE / 2;
    const point = (deg) => {
        const rad = ((deg - 90) * Math.PI) / 180;
        return [c + RADIUS * Math.cos(rad), c + RADIUS * Math.sin(rad)];
    };
    const [x1, y1] = point(startDeg);
    const [x2, y2] = point(endDeg);
    const large = endDeg - startDeg > 180 ? 1 : 0;
    return `M${x1.toFixed(2)} ${y1.toFixed(2)} A${RADIUS} ${RADIUS} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export function WeekGoalDial({ completed, goal }) {
    const segments = Math.max(1, Math.min(7, goal));
    const span = 360 / segments;
    const gap = segments === 1 ? 0 : GAP_DEG;

    return (
        <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
            <TickHalo size={SIZE + 28} inner={RADIUS + 13} outer={RADIUS + 18} />
            {/* Centro rebaixado: o número fica num poço, o arco por cima. */}
            <span className="vit-well absolute rounded-full" style={{ inset: STROKE + 9 }} aria-hidden="true" />
            <svg className="relative" width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
                {segments === 1 ? (
                    <circle
                        cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" strokeWidth={STROKE}
                        className={completed >= 1 ? 'stroke-cyan-400' : 'stroke-slate-600'}
                    />
                ) : Array.from({ length: segments }, (_, i) => (
                    <path
                        key={i}
                        data-testid="dial-segment"
                        data-done={i < completed ? 'true' : 'false'}
                        d={arcPath(i * span + gap / 2, (i + 1) * span - gap / 2)}
                        fill="none"
                        strokeWidth={STROKE}
                        strokeLinecap="round"
                        className={i < completed ? 'stroke-cyan-400' : 'stroke-slate-600'}
                    />
                ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                <span className="font-heading text-3xl font-semibold tabular-nums text-white">{completed}</span>
                <span className="mt-1 text-xs tabular-nums text-slate-400">de {goal}</span>
            </div>
        </div>
    );
}
