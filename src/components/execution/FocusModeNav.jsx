import { ChevronLeft, ChevronRight, Link2 } from 'lucide-react';
import { Button } from '../design-system/Button';
import { SyncStatusBadge } from '../design-system/SyncStatusBadge';

/**
 * Navegação Anterior/Próximo do Modo Foco — uma linha só, com o status de
 * sincronização como círculo de ícone na ponta direita (texto acessível via
 * `aria-label`/`title`). Um espaçador do mesmo tamanho na ponta esquerda
 * mantém o "N de M" centralizado.
 *
 * O cancelar treino morou na ponta esquerda desta linha até 05/12/2026; subiu
 * para a `ExecutionTopBar`, no lugar da CALC, para não ficar colado no
 * "Anterior" — ver o comentário lá.
 *
 * O rótulo do grupo é derivado do `groupId` (via `getGroupInfo` na página) e
 * **não** pode ser substituído pela tag de método do card: `method` é só
 * informativo, enquanto o `groupId` é o que de fato faz o Modo Foco alternar
 * os exercícios e adiar o descanso. Um exercício agrupado pelo botão de
 * corrente (ou vindo do PDF) costuma manter `method: "Convencional"`, então
 * sem este rótulo não sobraria nenhuma indicação do comportamento real. Fica
 * numa linha própria, centralizado, pra não disputar espaço com o stepper.
 *
 * Por isso o texto aqui descreve o **comportamento** ("Alterna em dupla") em
 * vez do nome do método ("Bi-set"): quando os dois campos coincidem, repetir
 * a mesma palavra faria parecer que é a mesma informação duplicada.
 */
/**
 * Estende a área de toque do Anterior/Próximo para 44px de altura sem crescer
 * a pílula de 28px (crítica Impeccable de 05/12/2026, F2): a linha mais alta
 * roubaria a folga que deixa o bi-set caber na tela. O `Button` tem
 * `overflow-hidden`, então um pseudo-elemento nele seria recortado; por isso a
 * faixa extra é um irmão por trás do botão, invisível e fora da árvore de
 * acessibilidade — o botão continua sendo o alvo de teclado e de leitor de tela.
 */
function TouchArea({ onPress, disabled, children }) {
    return (
        <span className="relative inline-flex">
            <span
                aria-hidden="true"
                data-testid="touch-area"
                onClick={disabled ? undefined : onPress}
                className="absolute -inset-x-1 -inset-y-2"
            />
            {children}
        </span>
    );
}

export function FocusModeNav({ currentExerciseIndex, totalExercises, onPrev, onNext, syncStatus, groupLabel }) {
    return (
        <div className="px-4 mb-1 flex flex-col pointer-events-auto relative z-40">
            {groupLabel && (
                <div className="flex justify-center mb-2">
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 text-[10px] font-bold uppercase tracking-wide">
                        <Link2 size={11} className="flex-shrink-0" />
                        <span className="truncate">{groupLabel}</span>
                    </span>
                </div>
            )}

            <div className="flex items-center justify-between gap-1.5">
                <span aria-hidden="true" className="h-8 w-8 flex-shrink-0" />

                <TouchArea onPress={onPrev} disabled={currentExerciseIndex === 0}>
                    <Button
                        variant="outline-primary-strong"
                        size="xs"
                        onClick={onPrev}
                        disabled={currentExerciseIndex === 0}
                        leftIcon={<ChevronLeft size={14} />}
                    >
                        Anterior
                    </Button>
                </TouchArea>

                <span className="text-xs font-bold text-slate-400 whitespace-nowrap">
                    {currentExerciseIndex + 1} de {totalExercises}
                </span>

                <TouchArea onPress={onNext} disabled={currentExerciseIndex === totalExercises - 1}>
                    <Button
                        variant="outline-primary-strong"
                        size="xs"
                        onClick={onNext}
                        disabled={currentExerciseIndex === totalExercises - 1}
                        rightIcon={<ChevronRight size={14} />}
                    >
                        Próximo
                    </Button>
                </TouchArea>

                <SyncStatusBadge status={syncStatus} compact />
            </div>
        </div>
    );
}
