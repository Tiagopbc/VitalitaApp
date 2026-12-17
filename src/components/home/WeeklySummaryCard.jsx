/**
 * WeeklySummaryCard.jsx
 * Resumo da home (Home v3, aprovada em 05/12/2026): mostrador da meta da
 * semana, dias em círculos pequenos e a classificação Bronze→Diamante com a
 * régua de 12 semanas. Substitui o StreakWeeklyGoalHybrid. Toque abre o
 * histórico, onde fica o calendário do mês.
 */
import React from 'react';
import { Check } from 'lucide-react';
import { WeekGoalDial } from './WeekGoalDial';
import { STREAK_TIERS, RULER_WEEKS, getStreakTier } from './streakTiers';

const DAY_LABELS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

function isSameDay(a, b) {
    return a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function weekMessage(completed, goal, daysLeft) {
    const remaining = Math.max(0, goal - completed);
    if (remaining === 0) return { text: 'Meta batida, bom trabalho', risk: false };
    const treinos = remaining === 1 ? 'Falta 1 treino' : `Faltam ${remaining} treinos`;
    if (remaining > daysLeft) {
        const dias = daysLeft === 0 ? 'não restam dias nesta semana' : daysLeft === 1 ? 'resta 1 dia' : `restam ${daysLeft} dias`;
        return { text: `${treinos} e ${dias}`, risk: true };
    }
    return { text: `${treinos} até domingo`, risk: false };
}

export function WeeklySummaryCard({ currentStreak, bestStreak, weeklyGoal, completedThisWeek, weekDays = [], onOpen, today = new Date() }) {
    const goal = Math.max(1, Number(weeklyGoal) || 0);
    const completed = Math.max(0, Number(completedThisWeek) || 0);
    const todayIndex = weekDays.findIndex((d) => isSameDay(d.fullDate, today));
    // Dias que ainda contam: de hoje até domingo, sem os já treinados. A meta
    // conta dias distintos, então um segundo treino hoje não adianta nada.
    const daysLeft = weekDays.slice(Math.max(0, todayIndex), 7).filter((d) => !d.trained).length;
    const message = weekMessage(completed, goal, daysLeft);
    const streak = Math.max(0, Number(currentStreak) || 0);
    const { tier, next } = getStreakTier(streak);

    return (
        <button
            type="button"
            onClick={onOpen}
            className="w-full text-left vit-raised-hero rounded-[20px] p-5 active:scale-[0.99] transition-transform"
            aria-label="Resumo da semana. Abrir histórico"
        >
            <div className="flex items-center gap-4">
                <WeekGoalDial completed={Math.min(completed, goal)} goal={goal} />
                <div className="min-w-0">
                    <h2 className="font-heading text-lg font-semibold text-white">Meta da semana</h2>
                    <p className={`mt-1 text-sm leading-snug text-balance ${message.risk ? 'text-amber-300' : 'text-slate-400'}`}>
                        {message.text}
                    </p>
                </div>
            </div>

            <div className="mt-4 flex justify-between">
                {weekDays.slice(0, 7).map((day, i) => {
                    const isToday = i === todayIndex;
                    return (
                        <div key={i} className="flex flex-col items-center gap-2">
                            <span className="text-xs font-semibold text-slate-400">{DAY_LABELS[i]}</span>
                            <span
                                data-testid="week-day"
                                data-trained={day.trained ? 'true' : 'false'}
                                className={`flex h-6 w-6 items-center justify-center rounded-full ${day.trained
                                    ? 'vit-done-dot'
                                    : isToday ? 'vit-well border-2 !border-cyan-400' : 'vit-well'}`}
                            >
                                {day.trained && <Check size={14} strokeWidth={3.5} className="text-[#071226]" />}
                            </span>
                        </div>
                    );
                })}
            </div>

            <div className="my-4 h-px bg-black/35 shadow-[0_1px_0_rgba(255,255,255,0.05)]" />

            <p className={`font-heading text-base font-semibold ${tier.text}`}>Classificação: {tier.name}</p>
            <p className="mt-0.5 text-xs text-slate-400 text-balance">
                {next
                    ? `Bata a meta ${next.min} semanas seguidas para chegar ${next.name === 'Prata' ? 'à' : 'ao'} ${next.name}`
                    : 'Nível máximo. Mantenha a sequência.'}
            </p>

            <div className="mt-3 flex items-end gap-1" aria-hidden="true">
                {Array.from({ length: RULER_WEEKS }, (_, i) => (
                    <span
                        key={i}
                        data-testid="ruler-week"
                        data-filled={i < streak ? 'true' : 'false'}
                        className={`flex-1 rounded-[2px] ${i % 4 === 0 ? 'h-4' : 'h-3'} ${i < streak ? `${tier.bar} shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]` : 'vit-well'}`}
                    />
                ))}
            </div>
            <div className="mt-2 flex justify-between text-xs font-semibold text-slate-400" aria-hidden="true">
                {STREAK_TIERS.map((t) => (
                    <span key={t.name} className={t.name === tier.name ? tier.text : ''}>
                        {t.min ? `${t.name} · ${t.min}` : t.name}
                    </span>
                ))}
            </div>

            <p className="mt-3 text-xs text-slate-400 tabular-nums">
                Sequência atual: {streak} {streak === 1 ? 'semana' : 'semanas'} · melhor: {bestStreak || 0}
            </p>
        </button>
    );
}
