/**
 * HomeDashboard.jsx
 * Tela inicial (Home v3, aprovada em 05/12/2026): saudação com a marca,
 * resumo da semana com a classificação, treino sugerido perto do polegar,
 * atalho de cardio e pensamento do dia no fim.
 *
 * Orquestrador fino (D17): dados e cache em src/hooks/home/, cada seção em
 * src/components/home/. Aqui ficam só a saudação, a composição e o modal de
 * cardio.
 */
import React, { useMemo, useState } from 'react';
import { BrandMark } from '../components/design-system/BrandMark';
import { AddCardioModal } from '../components/AddCardioModal';
import { DailyQuoteCard } from '../components/home/DailyQuoteCard';
import { SuggestedWorkoutCard } from '../components/home/SuggestedWorkoutCard';
import { WeeklySummaryCard } from '../components/home/WeeklySummaryCard';
import { getDailyQuote } from '../data/motivationalQuotes';
import { useHomeDashboardData } from '../hooks/home/useHomeDashboardData';
import { useShareQuote } from '../hooks/home/useShareQuote';

function formatToday(date) {
    const text = date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    return text.charAt(0).toUpperCase() + text.slice(1).replace('-feira', '');
}

export function HomeDashboard({
    onNavigateToCreateWorkout,
    onNavigateToWorkout,
    onNavigateToHistory,
    user
}) {
    const now = new Date();
    const hour = now.getHours();
    const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
    const firstName = user?.displayName?.split(' ')[0] || 'Atleta';

    // Frase do dia, fixa enquanto a tela está montada.
    const dailyQuote = useMemo(() => getDailyQuote(), []);
    const { shareQuoteRef, sharingQuote, shareQuote } = useShareQuote(dailyQuote);

    const {
        stats,
        loadingTemplates,
        loadingStats,
        suggestedWorkout
    } = useHomeDashboardData(user);

    const [isAddCardioOpen, setIsAddCardioOpen] = useState(false);

    return (
        <div className="pb-4 lg:pb-8 max-w-xl mx-auto w-full">
            <div className="w-full px-1 lg:px-0 flex flex-col">

                <div className="flex items-center gap-3 pt-1 pb-4 lg:pt-6">
                    <BrandMark size={32} className="text-slate-100 shrink-0" />
                    <div className="min-w-0">
                        <h1 className="truncate font-heading text-xl font-semibold text-white">
                            {greeting}, {firstName}
                        </h1>
                        <p className="text-sm text-slate-400">{formatToday(now)}</p>
                    </div>
                </div>

                {loadingStats ? (
                    <div className="w-full h-88 bg-slate-900/50 rounded-[20px] motion-safe:animate-pulse border border-slate-800" />
                ) : (
                    <WeeklySummaryCard
                        currentStreak={stats.currentStreak}
                        bestStreak={stats.bestStreak}
                        weeklyGoal={stats.weeklyGoal}
                        completedThisWeek={stats.completedThisWeek}
                        weekDays={stats.weekDays}
                        onOpen={onNavigateToHistory}
                        today={now}
                    />
                )}

                <SuggestedWorkoutCard
                    loading={loadingTemplates}
                    workout={suggestedWorkout}
                    onStart={onNavigateToWorkout}
                    onCreate={onNavigateToCreateWorkout}
                    onAddCardio={() => setIsAddCardioOpen(true)}
                />

                <DailyQuoteCard
                    quote={dailyQuote}
                    userName={user?.displayName || 'Atleta'}
                    sharing={sharingQuote}
                    onShare={shareQuote}
                    shareRef={shareQuoteRef}
                />
            </div>

            <AddCardioModal
                isOpen={isAddCardioOpen}
                onClose={() => setIsAddCardioOpen(false)}
                user={user}
            />
        </div>
    );
}
