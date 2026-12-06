/**
 * SetDial.jsx
 * Mostrador das séries ao lado do nome do exercício no Modo Foco: um arco
 * por série, ciano quando feita, azul na série da vez, apagado nas que
 * faltam. Substitui o "N Séries", o "x / N" e as pílulas repetidas (direção
 * de marca aprovada em 05/12/2026). No centro, o número da série da vez.
 */
import React from 'react';
import { Check } from 'lucide-react';
import { TickHalo } from '../design-system/TickHalo';

const SIZE = 52;
const RADIUS = 21;
const STROKE = 5;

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

function segmentClass(done, current) {
    if (done) return 'stroke-cyan-400';
    if (current) return 'stroke-blue-500';
    return 'stroke-slate-700';
}

export function SetDial({ totalSets, completedSets, currentSet }) {
    const total = Math.max(1, totalSets);
    const allDone = completedSets.filter(Boolean).length === total;
    const span = 360 / total;
    const gap = total === 1 ? 0 : Math.min(18, span * 0.3);

    return (
        <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
            <TickHalo size={SIZE + 16} inner={RADIUS + 7} outer={RADIUS + 11} />
            <span className="vit-well absolute rounded-full" style={{ inset: STROKE + 5 }} aria-hidden="true" />
            <svg className="relative" width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
                {total === 1 ? (
                    <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" strokeWidth={STROKE}
                        className={segmentClass(completedSets[0], currentSet === 1)} />
                ) : Array.from({ length: total }, (_, i) => {
                    const done = Boolean(completedSets[i]);
                    const current = !done && currentSet === i + 1;
                    return (
                        <path
                            key={i}
                            data-testid="set-arc"
                            data-state={done ? 'done' : current ? 'current' : 'todo'}
                            d={arcPath(i * span + gap / 2, (i + 1) * span - gap / 2)}
                            fill="none"
                            strokeWidth={STROKE}
                            strokeLinecap="round"
                            className={segmentClass(done, current)}
                        />
                    );
                })}
            </svg>
            <span className="absolute inset-0 flex items-center justify-center font-heading text-lg font-bold text-white">
                {allDone ? <Check size={20} strokeWidth={3} className="text-cyan-400" /> : currentSet}
            </span>
        </div>
    );
}
