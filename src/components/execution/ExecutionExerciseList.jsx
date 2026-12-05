/**
 * ExecutionExerciseList.jsx
 * Os exercícios do treino em andamento: no Modo Foco, só o exercício atual
 * (com a prévia da volta, se for bi-set/circuito); fora dele, os exercícios
 * em blocos, com os agrupados juntos. JSX movido de WorkoutExecutionPage.
 */
import React from 'react';
import { ExerciseCard } from './ExerciseCard';
import { ExerciseGroupCard } from './ExerciseGroupCard';
import { computeGroupSegments, getGroupRoundPreview } from '../../utils/exerciseGroups';

export function ExecutionExerciseList({ focusMode, exercises, currentExerciseIndex, activeSetIndices, progression, cardHandlers }) {
    return (
        <>
            {/* `flex-1` absorve a sobra de altura.

                No Modo Foco a página tem a altura exata da tela (ver
                WorkoutExecutionPage): a navegação fica no topo, o "FINALIZAR
                TREINO" embaixo, e só este `<main>` pode rolar — `min-h-0`
                deixa ele encolher abaixo do conteúdo, senão o flex o esticaria
                e empurraria o rodapé para fora da tela. Exercício simples cabe
                e não rola nada; bi-set com prévia da volta ou drop set com as
                linhas de drop podem passar da altura, e aí rola só a ficha.

                A centralização é por `my-auto` no invólucro, não por
                `justify-center` no `<main>`: num contêiner rolável,
                `justify-center` com conteúdo mais alto que ele joga o excesso
                para cima do topo, onde a rolagem não alcança.

                O invólucro cresce (`flex-1`) e o card, com `fill`, cresce
                junto: exercício de uma variação ganha a mesma altura de um drop
                set em vez de boiar baixinho no meio da tela. O teto de 36rem
                (~576px, o drop set de 2 linhas num iPhone grande) evita um card
                esticado demais em tela alta; `min-h-min` vence o `max-h`
                quando o conteúdo é maior que o teto (tri-set, 3+ reduções), e
                aí o `<main>` rola. */}
            <main className={`px-4 mt-2 space-y-4 flex-1 ${focusMode ? 'flex flex-col min-h-0 overflow-y-auto overscroll-contain' : ''}`}>
                {focusMode ? (
                    exercises.length > 0 && (
                        <div data-testid="focus-card-slot" className="my-auto flex flex-1 flex-col max-h-[36rem] min-h-min">
                            <ExerciseCard
                                key={exercises[currentExerciseIndex].id}
                                exercise={exercises[currentExerciseIndex]}
                                activeSetIndices={activeSetIndices}
                                progression={progression}
                                handlers={cardHandlers}
                                groupRound={getGroupRoundPreview(exercises, currentExerciseIndex)}
                                fill
                            />
                        </div>
                    )
                ) : (
                    computeGroupSegments(exercises).map((segment) => (
                        <ExerciseGroupCard
                            key={segment.groupId || `seg-${segment.indices[0]}`}
                            segment={segment}
                            exercises={exercises}
                            activeSetIndices={activeSetIndices}
                            progression={progression}
                            handlers={cardHandlers}
                        />
                    ))
                )}
            </main>
        </>
    );
}
