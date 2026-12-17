/**
 * SuggestedWorkoutCard.jsx
 * Treino sugerido da home numa linha só, com o play redondo à direita (perto
 * do polegar), e o atalho pequeno para registrar cardio. Sem bloco grande nem
 * brilho (Home v3, aprovada em 05/12/2026).
 */
import React from 'react';
import { Dumbbell, Play, Plus, Activity } from 'lucide-react';
import { EmptyState } from '../design-system/EmptyState';
import { Button } from '../design-system/Button';

export function SuggestedWorkoutCard({ loading, workout, onStart, onCreate, onAddCardio }) {
    const exerciseCount = workout?.exercises?.length || 0;

    return (
        <div className="mt-4">
            {loading ? (
                <div className="w-full h-24 bg-slate-900/50 rounded-[20px] motion-safe:animate-pulse border border-slate-800" />
            ) : workout ? (
                <button
                    type="button"
                    onClick={() => onStart(workout.id, workout.name)}
                    className="w-full flex items-center gap-4 vit-raised rounded-[20px] p-4 text-left active:scale-[0.99] transition-transform"
                >
                    <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-slate-400">Treino sugerido</p>
                        <h2 className="mt-0.5 line-clamp-2 font-heading text-lg font-semibold text-white">{workout.name}</h2>
                        <p className="mt-0.5 text-xs tabular-nums text-slate-400">
                            {exerciseCount} {exerciseCount === 1 ? 'exercício' : 'exercícios'} · ~60 min
                        </p>
                    </div>
                    <span
                        aria-hidden="true"
                        className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full vit-cta"
                    >
                        <Play size={20} fill="#071226" className="ml-0.5 text-[#071226]" />
                    </span>
                </button>
            ) : (
                <EmptyState
                    icon={<Dumbbell size={26} />}
                    title="Nenhum treino criado"
                    description="Crie sua primeira ficha para começar a treinar com acompanhamento."
                    action={
                        <Button
                            onClick={onCreate}
                            size="sm"
                            className="rounded-xl"
                            leftIcon={<Plus size={16} />}
                        >
                            Criar treino
                        </Button>
                    }
                />
            )}

            <div className="mt-3 flex justify-center">
                <button
                    type="button"
                    onClick={onAddCardio}
                    className="inline-flex h-11 items-center gap-2 vit-raised rounded-full px-4 text-sm font-semibold text-slate-200 hover:text-white transition-colors"
                >
                    <Activity size={16} strokeWidth={2.4} className="text-slate-400" />
                    Registrar cardio
                </button>
            </div>
        </div>
    );
}
