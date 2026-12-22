import { formatKg } from '../../utils/formatKg';

const MAX_ROWS = 3;

function headline(evolution) {
    const records = evolution.filter(item => item.isRecord).length;
    if (records > 0) return records === 1 ? '1 recorde hoje' : `${records} recordes hoje`;
    return evolution.length === 1 ? 'Carga maior em 1 exercício' : `Carga maior em ${evolution.length} exercícios`;
}

/**
 * Evolução no fim do treino: recordes de carga e aumento sobre a última vez.
 * Sem nada que tenha subido, não ocupa espaço.
 */
export function SessionEvolution({ evolution = [] }) {
    if (evolution.length === 0) return null;
    const hidden = evolution.length - MAX_ROWS;

    return (
        <section aria-label="Sua evolução" className="w-full vit-raised rounded-2xl px-4 py-3">
            <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-heading text-lg font-semibold text-white">{headline(evolution)}</h2>
                <span className="shrink-0 text-xs text-slate-400">vs. última vez</span>
            </div>
            <ul className="mt-1">
                {evolution.slice(0, MAX_ROWS).map(({ name, weight, increase, isRecord }) => (
                    <li key={name} className="flex items-baseline gap-3 py-1 text-sm">
                        <span className="min-w-0 flex-1 truncate text-slate-300">{name}</span>
                        {isRecord && <span className="shrink-0 text-xs font-semibold text-cyan-300">recorde</span>}
                        <span className="shrink-0 tabular-nums text-slate-400">{formatKg(weight)} kg</span>
                        <span className="w-16 shrink-0 text-right font-semibold tabular-nums text-white">+{formatKg(increase)} kg</span>
                    </li>
                ))}
            </ul>
            {hidden > 0 && (
                <p className="text-xs text-slate-400">
                    e mais {hidden} {hidden === 1 ? 'exercício' : 'exercícios'} com carga maior
                </p>
            )}
        </section>
    );
}
