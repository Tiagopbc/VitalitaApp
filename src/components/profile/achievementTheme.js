import { Crown, Dumbbell, Medal, Zap } from 'lucide-react';

/**
 * Tema visual (cores + ícone) de uma conquista, derivado da sua categoria.
 * Extraído do ProfilePage; mantém exatamente as mesmas classes por categoria.
 */
export function getAchievementTheme(category) {
    if (category === 'Consistência') {
        return {
            text: 'text-[#22c9e8]', // Cyan-400
            bg: 'bg-[#083344]', // Cyan-950
            border: 'border-[#155e75]', // Cyan-800
            glow: '',
            gradient: 'from-[#22c9e8]/20 to-transparent',
            Icon: Zap
        };
    }

    if (category === 'Volume') {
        return {
            text: 'text-purple-400',
            bg: 'bg-purple-900/20',
            border: 'border-purple-500/20',
            glow: '',
            gradient: 'from-purple-500/20 to-transparent',
            Icon: Dumbbell
        };
    }

    if (category === 'Força') {
        return {
            text: 'text-emerald-400',
            bg: 'bg-emerald-900/20',
            border: 'border-emerald-500/20',
            glow: '',
            gradient: 'from-emerald-500/20 to-transparent',
            Icon: Crown
        };
    }

    return {
        text: 'text-amber-500',
        bg: 'bg-amber-500/10',
        border: 'border-amber-500/20',
        glow: '',
        gradient: 'from-amber-500/20 to-transparent',
        Icon: Medal
    };
}
