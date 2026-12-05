/**
 * FinishWorkoutFooter.jsx
 * Rodapé com o "FINALIZAR TREINO", encostado na base da tela pelo fluxo da
 * página. JSX movido de WorkoutExecutionPage.
 */
import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '../design-system/Button';

/**
 * `emphasized` (todas as séries feitas): só então o FINALIZAR vira o botão
 * verde e cheio. Antes disso ele é secundário, em contorno — era o elemento
 * mais chamativo da tela, na área do polegar, enquanto a ação repetida do
 * treino é o CONCLUIR SÉRIE (crítica Impeccable de 05/12/2026, F1). Continua
 * sempre disponível: terminar com séries puladas é um caso legítimo.
 */
export function FinishWorkoutFooter({ saving, onFinish, compact = false, emphasized = false }) {
    return (
        /* `mt-auto` encosta o rodapé na base da tela sem `position:
           fixed` — com ficha curta (série de linha única) o
           "FINALIZAR TREINO" ficava colado no "CONCLUIR SÉRIE" e
           rendia toque errado. O `pb` não repete
           `env(safe-area-inset-bottom)`: o `body` já reserva esse
           espaço e somar de novo deixava o botão boiando acima do
           rodapé real.

           `compact` (Modo Foco): o `pt-8` vira `pt-3`. Lá a ficha mora num
           `<main>` próprio, separado do rodapé, então não há risco de colar no
           "CONCLUIR SÉRIE" — e os 20px fazem falta para drop set e bi-set
           caberem na tela sem rolar. */
        <div
            data-testid="workout-finish-footer"
            className={`w-full mt-auto ${compact ? 'pt-3' : 'pt-8'} pb-1`}
        >
            <div className="max-w-2xl mx-auto flex justify-center">
                <div className="space-y-4 w-full flex flex-col items-center px-4">
                    <Button
                        onClick={onFinish}
                        disabled={saving}
                        variant={emphasized ? 'success' : 'secondary'}
                        className={emphasized
                            ? 'w-auto min-w-[240px] px-8 font-bold h-12 rounded-full tracking-wide flex items-center justify-center gap-2 shadow-[0_4px_30px_rgba(34,197,94,0.2)]'
                            : 'w-auto min-w-[200px] px-6 font-bold h-11 rounded-full tracking-wide flex items-center justify-center gap-2 text-slate-300'}
                    >
                        {saving ? (
                            'SALVANDO...'
                        ) : (
                            <>
                                <CheckCircle2 size={emphasized ? 18 : 16} strokeWidth={emphasized ? 3 : 2.5} />
                                FINALIZAR TREINO
                            </>
                        )}
                    </Button>
                </div>
            </div>
        </div>
    );
}
