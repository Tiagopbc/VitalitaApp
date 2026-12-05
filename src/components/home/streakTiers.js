/**
 * streakTiers.js
 * Classificação por semanas seguidas batendo a meta: Bronze, Prata (4),
 * Ouro (8) e Diamante (12). Os limites são os mesmos do card antigo.
 */
export const STREAK_TIERS = [
    { name: 'Bronze', min: 0, text: 'text-[#c98a5a]', bar: 'bg-[#c98a5a]' },
    { name: 'Prata', min: 4, text: 'text-slate-300', bar: 'bg-slate-300' },
    { name: 'Ouro', min: 8, text: 'text-amber-400', bar: 'bg-amber-400' },
    { name: 'Diamante', min: 12, text: 'text-purple-400', bar: 'bg-purple-400' },
];

export const RULER_WEEKS = 12;

export function getStreakTier(streak) {
    const value = Math.max(0, Number(streak) || 0);
    let index = 0;
    STREAK_TIERS.forEach((tier, i) => {
        if (value >= tier.min) index = i;
    });
    return { tier: STREAK_TIERS[index], next: STREAK_TIERS[index + 1] || null };
}
