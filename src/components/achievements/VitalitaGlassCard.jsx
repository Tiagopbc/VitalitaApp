import React, { forwardRef } from 'react';
import { Medal, Zap, Dumbbell, Crown } from 'lucide-react';

// Use forwardRef to allow capturing the element for sharing/downloading
export const VitalitaGlassCard = forwardRef(({ achievement, className = '' }, ref) => {
    // Default values if no achievement is provided (for preview/fallback)
    const title = achievement?.title || "Nova Conquista";
    const description = achievement?.description || "Complete seu primeiro treino e inicie sua jornada no Vitalità.";
    const category = achievement?.category || 'Geral';
    // If icon is not provided in achievement object, infer it from category or use Medal
    let Icon = achievement?.icon || Medal;

    // Uma cor por categoria (a mesma do ProfilePage), só no ícone, no rótulo e no título.
    const themes = {
        'Consistência': { main: '#22c9e8', icon: Zap },
        'Volume': { main: '#c084fc', icon: Dumbbell },
        'Força': { main: '#34d399', icon: Crown },
        'Geral': { main: '#f59e0b', icon: Medal }
    };

    const theme = themes[category] || themes['Geral'];

    // Override icon if category dictates it and specific icon wasn't passed (or we want to enforce category icon)
    // Actually, usually achievement object might not have instance of Icon component, so better to use theme icon if valid
    if (!achievement?.icon && theme.icon) {
        Icon = theme.icon;
    }

    return (
        <div
            ref={ref}
            className={`theme-dark-locked relative flex h-[500px] w-[340px] flex-col overflow-hidden rounded-[28px] border border-[#13223f] bg-[#0a1830] p-8 shadow-2xl ${className}`}
        >
            <div className="flex h-full flex-col justify-between">
                <p className="text-center text-sm font-medium" style={{ color: theme.main }}>
                    Nova conquista
                </p>

                <div className="flex flex-col items-center text-center">
                    <div className="mb-8 flex h-32 w-32 items-center justify-center rounded-3xl border border-[#13223f] bg-[#0c1a33]">
                        <Icon className="h-16 w-16" strokeWidth={1.5} style={{ color: theme.main }} />
                    </div>

                    <h2 className="mb-2 text-3xl font-semibold" style={{ color: theme.main }}>
                        {title}
                    </h2>

                    <p className="text-sm font-normal leading-relaxed text-slate-400">
                        {description}
                    </p>
                </div>

                <p className="text-center text-xs text-slate-400">Vitalità</p>
            </div>
        </div>
    );
});

VitalitaGlassCard.displayName = 'VitalitaGlassCard';
