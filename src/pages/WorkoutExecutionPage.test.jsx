import React from 'react';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { WorkoutExecutionPage } from './WorkoutExecutionPage';
import { useWorkoutSession } from '../hooks/useWorkoutSession';
import { useWorkoutTimer } from '../hooks/useWorkoutTimer';
import { checkNewAchievements } from '../utils/evaluateAchievements';
import { userPreferencesService } from '../services/userPreferencesService';
import { workoutService } from '../services/workoutService';

vi.mock('../hooks/useWorkoutSession', () => ({
    useWorkoutSession: vi.fn()
}));

vi.mock('../hooks/useWorkoutTimer', () => ({
    useWorkoutTimer: vi.fn()
}));

const mockFinishWorkout = vi.fn();

vi.mock('../context/WorkoutContext', () => ({
    useWorkout: () => ({ finishWorkout: mockFinishWorkout })
}));

vi.mock('../components/design-system/Button', () => ({
    Button: (props) => {
        const { children, onClick, disabled, loading, ...rest } = props;
        delete rest.leftIcon;
        delete rest.rightIcon;
        delete rest.variant;
        delete rest.size;
        delete rest.fullWidth;
        return (
            <button onClick={onClick} disabled={disabled || loading} {...rest}>
                {children}
            </button>
        );
    }
}));


vi.mock('../components/design-system/Toast', () => ({
    Toast: ({ message }) => <div>{message}</div>
}));

vi.mock('../components/design-system/Skeleton', () => ({
    Skeleton: () => <div>Skeleton</div>
}));

// O card é mockado, mas expõe o `groupRound` recebido: o que esta suíte
// verifica é a fiação (a página calcular e passar o resumo da volta). A
// renderização dos dois estados do aviso é coberta por GroupRoundNotice.test.
vi.mock('../components/execution/ExerciseSetCard', () => ({
    ExerciseSetCard: ({ groupRound }) => (
        <div>
            Card
            {groupRound && (
                <div data-testid="card-group-round">
                    {groupRound.label}|{groupRound.nextName}|{String(groupRound.roundNotStarted)}
                </div>
            )}
        </div>
    )
}));

vi.mock('../components/execution/RestTimer', () => ({
    RestTimer: () => <div>Timer</div>
}));

vi.mock('../components/MethodModal', () => ({
    default: () => <div>MethodModal</div>
}));

vi.mock('../components/achievements/AchievementUnlockedModal', () => ({
    AchievementUnlockedModal: () => <div>AchievementModal</div>
}));

vi.mock('../components/sharing/ShareableWorkoutCard', () => ({
    ShareableWorkoutCard: () => <div>ShareCard</div>
}));

vi.mock('canvas-confetti', () => ({
    default: vi.fn()
}));

vi.mock('html-to-image', () => ({
    toPng: vi.fn().mockResolvedValue('data:image/png;base64,AAA')
}));

vi.mock('../utils/evaluateAchievements', () => ({
    checkNewAchievements: vi.fn()
}));

vi.mock('../services/workoutService', () => ({
    SESSION_LIMITS: { achievementCheck: 300 },
    workoutService: { getRecentSessions: vi.fn() }
}));

vi.mock('../services/userPreferencesService', () => ({
    userPreferencesService: {
        getWorkoutPreferences: vi.fn().mockResolvedValue({}),
        updateWorkoutPreferences: vi.fn().mockResolvedValue()
    }
}));

const baseExercises = [
    {
        id: 'ex-1',
        name: 'Supino',
        method: 'Convencional',
        reps: '10',
        sets: [{ id: 's1', completed: false, reps: '10', weight: '40' }]
    }
];

// Dois exercícios ligados por `groupId` mas com `method: 'Convencional'` — o
// caso real do botão de corrente e da importação por PDF, que definem só o
// agrupamento. É `groupId` (não `method`) que faz o Modo Foco alternar os
// exercícios e adiar o descanso, então o rótulo do grupo precisa aparecer
// mesmo com o método "Convencional".
const groupedExercises = [
    {
        id: 'ex-1',
        name: 'Supino',
        method: 'Convencional',
        groupId: 'grp_1',
        reps: '10',
        sets: [{ id: 's1', completed: false, reps: '10', weight: '40' }]
    },
    {
        id: 'ex-2',
        name: 'Crucifixo',
        method: 'Convencional',
        groupId: 'grp_1',
        reps: '12',
        sets: [{ id: 's2', completed: false, reps: '12', weight: '20' }]
    }
];

describe('WorkoutExecutionPage', () => {
    let baseReturn;
    beforeEach(() => {
        vi.clearAllMocks();
        mockFinishWorkout.mockClear();
        useWorkoutTimer.mockReturnValue({
            elapsedSeconds: 0,
            setElapsedSeconds: vi.fn()
        });
        baseReturn = {
            loading: false,
            saving: false,
            error: null,
            setError: vi.fn(),
            template: { name: 'Treino A' },
            exercises: baseExercises,
            initialElapsed: 0,
            updateExerciseSet: vi.fn(),
            updateNotes: vi.fn(),
            completeSetAutoFill: vi.fn(),
            finishSession: vi.fn().mockResolvedValue(true),
            syncSession: vi.fn(),
            discardSession: vi.fn().mockResolvedValue(),
            updateSetMultiple: vi.fn(),
            toggleExerciseWeightMode: vi.fn()
        };
        useWorkoutSession.mockReturnValue(baseReturn);
        checkNewAchievements.mockResolvedValue([]);
        workoutService.getRecentSessions.mockResolvedValue([]);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('opens cancel modal and confirms discard', async () => {
        render(<WorkoutExecutionPage user={{ uid: 'u1' }} />);

        fireEvent.click(screen.getByRole('button', { name: 'Cancelar treino' }));
        expect(screen.getByText('Cancelar Treino?')).toBeInTheDocument();

        const confirmButton = screen.getByRole('button', { name: 'Confirmar' });
        await act(async () => {
            fireEvent.click(confirmButton);
            await Promise.resolve();
        });

        expect(baseReturn.discardSession).toHaveBeenCalled();
        expect(mockFinishWorkout).toHaveBeenCalled();
    });

    it('keeps cancel reachable in the top bar when focus mode is on', () => {
        render(<WorkoutExecutionPage user={{ uid: 'u1' }} />);

        fireEvent.click(screen.getByRole('button', { name: 'FOCO' }));

        fireEvent.click(screen.getByRole('button', { name: 'Cancelar treino' }));
        expect(screen.getByText('Cancelar Treino?')).toBeInTheDocument();
    });

    it('shows the group label in focus mode for a grouped exercise whose method is Convencional', () => {
        // Volta já começada: o bloco grande do `GroupRoundNotice` virou uma
        // linha, então o rótulo volta para a navegação.
        const started = groupedExercises.map((ex, i) => i === 1
            ? { ...ex, sets: ex.sets.map(set => ({ ...set, completed: true })) }
            : ex);
        useWorkoutSession.mockReturnValue({ ...baseReturn, exercises: started });
        render(<WorkoutExecutionPage user={{ uid: 'u1' }} />);

        fireEvent.click(screen.getByRole('button', { name: 'FOCO' }));

        // `groupId` — não `method` — é o que faz o Modo Foco alternar os
        // exercícios; sem este rótulo o usuário não teria como saber disso.
        // O texto descreve o comportamento, não o nome do método, para não
        // repetir a tag "Bi-set" que o card já mostra.
        expect(screen.getByText('Alterna em dupla')).toBeInTheDocument();
    });

    it('hides the group label while the round has not started, since the round notice already says it', () => {
        useWorkoutSession.mockReturnValue({ ...baseReturn, exercises: groupedExercises });
        render(<WorkoutExecutionPage user={{ uid: 'u1' }} />);

        fireEvent.click(screen.getByRole('button', { name: 'FOCO' }));

        // O bloco "prepare os dois" já explica a alternância; os dois juntos
        // empurravam o bi-set para fora da tela.
        expect(screen.queryByText('Alterna em dupla')).not.toBeInTheDocument();
        expect(screen.getByTestId('card-group-round')).toHaveTextContent('|true');
    });

    it('omits the group label in focus mode for an ungrouped exercise', () => {
        render(<WorkoutExecutionPage user={{ uid: 'u1' }} />);

        fireEvent.click(screen.getByRole('button', { name: 'FOCO' }));

        expect(screen.queryByText(/Alterna/i)).not.toBeInTheDocument();
    });

    it('omits the group label when the card method tag already describes the grouping', () => {
        // Caminho da importação por PDF: define `groupId` e `method: "Bi-set"`.
        // O card já mostra a tag, então repetir no topo só polui.
        useWorkoutSession.mockReturnValue({
            ...baseReturn,
            exercises: groupedExercises.map(ex => ({ ...ex, method: 'Bi-set' }))
        });
        render(<WorkoutExecutionPage user={{ uid: 'u1' }} />);

        fireEvent.click(screen.getByRole('button', { name: 'FOCO' }));

        expect(screen.queryByText(/Alterna/i)).not.toBeInTheDocument();
    });

    // No Modo Foco só um exercício aparece por vez, então nada revelaria que
    // concluir a série salta para o parceiro — que pode exigir outro
    // equipamento. Nomear o parceiro é a informação que faltava.
    it('passes the group round preview to the card in focus mode', () => {
        useWorkoutSession.mockReturnValue({ ...baseReturn, exercises: groupedExercises });
        render(<WorkoutExecutionPage user={{ uid: 'u1' }} />);

        fireEvent.click(screen.getByRole('button', { name: 'FOCO' }));

        // `method` é "Convencional" nestes dados: o resumo vem do `groupId`.
        expect(screen.getByTestId('card-group-round')).toHaveTextContent('Bi-set|Crucifixo|true');
    });

    it('omits the group round preview for an ungrouped exercise', () => {
        render(<WorkoutExecutionPage user={{ uid: 'u1' }} />);

        fireEvent.click(screen.getByRole('button', { name: 'FOCO' }));

        expect(screen.queryByTestId('card-group-round')).not.toBeInTheDocument();
    });

    it('marks the round as started once any member has a completed set', () => {
        const started = groupedExercises.map((ex, i) =>
            i === 0 ? { ...ex, sets: [{ ...ex.sets[0], completed: true }] } : ex
        );
        useWorkoutSession.mockReturnValue({ ...baseReturn, exercises: started });
        render(<WorkoutExecutionPage user={{ uid: 'u1' }} />);

        fireEvent.click(screen.getByRole('button', { name: 'FOCO' }));

        expect(screen.getByTestId('card-group-round')).toHaveTextContent('Bi-set|Crucifixo|false');
    });

    // A lista mostra os exercícios do grupo juntos na moldura do
    // ExerciseGroupCard — lá o aviso seria redundante.
    it('does not pass the group round preview outside focus mode', () => {
        useWorkoutSession.mockReturnValue({ ...baseReturn, exercises: groupedExercises });
        render(<WorkoutExecutionPage user={{ uid: 'u1' }} />);

        expect(screen.queryByTestId('card-group-round')).not.toBeInTheDocument();
    });

    it('finishes workout and shows finish modal', async () => {
        render(<WorkoutExecutionPage user={{ uid: 'u1' }} />);

        fireEvent.click(screen.getByRole('button', { name: /FINALIZAR TREINO/i }));
        expect(screen.getByText('Finalizar Treino?')).toBeInTheDocument();
        expect(screen.getByRole('list', { name: 'Séries que faltam' })).toHaveTextContent(baseExercises[0].name);

        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
        });

        await act(async () => {
            await Promise.resolve();
        });
        expect(baseReturn.finishSession).toHaveBeenCalled();

        expect(await screen.findByText('Compartilhar Resultado', {}, { timeout: 2000 })).toBeInTheDocument();
    });

    describe('evolução no fim do treino', () => {
        const done = weight => [{
            ...baseExercises[0],
            sets: [{ id: 's1', completed: true, reps: '10', weight }]
        }];
        const finish = async () => {
            fireEvent.click(screen.getByRole('button', { name: /FINALIZAR TREINO/i }));
            await act(async () => {
                fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
            });
        };

        it('mostra recorde e aumento com o histórico lido na abertura, sem rede no fim', async () => {
            const previous = [{ id: 'a', exercises: done('40') }];
            workoutService.getRecentSessions.mockResolvedValueOnce(previous);
            useWorkoutSession.mockReturnValue({ ...baseReturn, exercises: done('45') });
            render(<WorkoutExecutionPage user={{ uid: 'u1' }} />);
            await act(async () => { await Promise.resolve(); });
            // A rede cai depois de abrir o treino: qualquer leitura nova ficaria pendurada.
            workoutService.getRecentSessions.mockReturnValue(new Promise(() => {}));

            await finish();

            const section = await screen.findByRole('region', { name: 'Sua evolução' });
            expect(section).toHaveTextContent('1 recorde hoje');
            expect(section).toHaveTextContent('+5 kg');
            // As conquistas usam a mesma lista, que não contém o treino recém-salvo.
            const [, , source] = checkNewAchievements.mock.calls[0];
            await expect(source.getRecentSessions()).resolves.toBe(previous);
            expect(workoutService.getRecentSessions).toHaveBeenCalledTimes(1);
        });

        it.each([
            ['nada subiu', () => Promise.resolve([{ exercises: done('50') }])],
            ['o histórico falhou', () => Promise.reject(new Error('offline'))]
        ])('termina normalmente sem a seção quando %s', async (_caso, load) => {
            vi.spyOn(console, 'warn').mockImplementation(() => {});
            workoutService.getRecentSessions.mockImplementationOnce(load);
            useWorkoutSession.mockReturnValue({ ...baseReturn, exercises: done('45') });
            render(<WorkoutExecutionPage user={{ uid: 'u1' }} />);

            await finish();

            expect(await screen.findByText('Compartilhar Resultado')).toBeInTheDocument();
            expect(screen.queryByRole('region', { name: 'Sua evolução' })).not.toBeInTheDocument();
        });

        it('não prende o fim do treino se o histórico nunca responder', async () => {
            vi.useFakeTimers();
            workoutService.getRecentSessions.mockReturnValue(new Promise(() => {}));
            useWorkoutSession.mockReturnValue({ ...baseReturn, exercises: done('45') });
            render(<WorkoutExecutionPage user={{ uid: 'u1' }} />);

            await finish();
            await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
            vi.useRealTimers();

            expect(await screen.findByText('Compartilhar Resultado')).toBeInTheDocument();
        });
    });

    // O "FINALIZAR TREINO" fica no fim da tela pelo fluxo (coluna flex +
    // `mt-auto`), nunca por `position: fixed` — botão flutuante sobre a ficha
    // foi justamente o que gerava toque errado no "CONCLUIR SÉRIE".
    it('keeps the finish button pinned to the bottom in both modes', () => {
        render(<WorkoutExecutionPage user={{ uid: 'u1' }} />);

        const page = screen.getByTestId('workout-execution-page');
        const footer = screen.getByTestId('workout-finish-footer');

        const expectBottomLayout = () => {
            expect(page.className).toContain('flex');
            expect(page.className).toContain('flex-col');
            expect(page.className).toContain('min-h-[calc(100dvh');
            expect(footer.className).toContain('mt-auto');
            expect(footer.className).not.toContain('fixed');
            // O `body` já reserva o safe-area inferior: repetir aqui deixava o
            // botão boiando acima do rodapé real.
            expect(footer.className).not.toContain('safe-area-inset-bottom');
        };

        expect(page).toHaveAttribute('data-focus-mode', 'false');
        expectBottomLayout();

        fireEvent.click(screen.getByRole('button', { name: 'FOCO' }));

        expect(page).toHaveAttribute('data-focus-mode', 'true');
        expectBottomLayout();
    });

    it('centers the exercise card in the leftover height only in focus mode', () => {
        const { container } = render(<WorkoutExecutionPage user={{ uid: 'u1' }} />);
        const main = container.querySelector('main');

        expect(main.className).toContain('flex-1');
        expect(screen.queryByTestId('focus-card-slot')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'FOCO' }));

        // `my-auto` e não `justify-center`: num contêiner rolável, o
        // `justify-center` cortaria o topo de uma ficha mais alta que a tela.
        expect(main.className).not.toContain('justify-center');
        expect(screen.getByTestId('focus-card-slot').className).toContain('my-auto');
        // O invólucro cresce até um teto, para o card de uma variação ter a
        // altura de um drop set em vez de boiar baixinho no meio da tela.
        expect(screen.getByTestId('focus-card-slot').className).toContain('flex-1');
        expect(screen.getByTestId('focus-card-slot').className).toContain('max-h-[36rem]');
    });

    // Modo Foco cabe numa tela: a página tem altura travada, o documento não
    // rola e só a ficha rola por dentro quando não cabe (bi-set, drop set).
    it('locks the page to the viewport in focus mode, scrolling only the card', () => {
        const { container } = render(<WorkoutExecutionPage user={{ uid: 'u1' }} />);
        const page = screen.getByTestId('workout-execution-page');
        const main = container.querySelector('main');

        expect(page.className).not.toContain('overflow-hidden');
        expect(document.documentElement).not.toHaveClass('scroll-locked');

        fireEvent.click(screen.getByRole('button', { name: 'FOCO' }));

        expect(page.className).toContain('h-[calc(100dvh');
        expect(page.className).toContain('overflow-hidden');
        expect(main.className).toContain('min-h-0');
        expect(main.className).toContain('overflow-y-auto');
        expect(document.documentElement).toHaveClass('scroll-locked');
        // Rodapé encolhido no Foco: o `pt-8` do modo normal é o que faltava
        // para drop set e bi-set caberem.
        expect(screen.getByTestId('workout-finish-footer').className).toContain('pt-3');

        fireEvent.click(screen.getByRole('button', { name: 'FOCO' }));

        expect(document.documentElement).not.toHaveClass('scroll-locked');
    });

    // O modo de execução (normal ou Foco) é lembrado no perfil: o próximo
    // treino abre no último modo escolhido, em qualquer aparelho.
    it('abre no Modo Foco quando o último modo salvo é foco', async () => {
        userPreferencesService.getWorkoutPreferences.mockResolvedValueOnce({ executionMode: 'foco' });
        render(<WorkoutExecutionPage user={{ uid: 'u1' }} />);

        await waitFor(() => {
            expect(screen.getByTestId('workout-execution-page')).toHaveAttribute('data-focus-mode', 'true');
        });
    });

    it('abre no modo normal quando não há modo salvo', async () => {
        render(<WorkoutExecutionPage user={{ uid: 'u1' }} />);

        await act(async () => { await Promise.resolve(); });
        expect(screen.getByTestId('workout-execution-page')).toHaveAttribute('data-focus-mode', 'false');
    });

    it('salva o modo escolhido a cada troca', () => {
        render(<WorkoutExecutionPage user={{ uid: 'u1' }} />);

        fireEvent.click(screen.getByRole('button', { name: 'FOCO' }));
        expect(userPreferencesService.updateWorkoutPreferences).toHaveBeenLastCalledWith('u1', { executionMode: 'foco' });

        fireEvent.click(screen.getByRole('button', { name: 'FOCO' }));
        expect(userPreferencesService.updateWorkoutPreferences).toHaveBeenLastCalledWith('u1', { executionMode: 'normal' });
    });

    it('não sobrescreve a troca feita antes de a preferência carregar', async () => {
        let resolvePrefs;
        userPreferencesService.getWorkoutPreferences.mockReturnValueOnce(new Promise(r => { resolvePrefs = r; }));
        render(<WorkoutExecutionPage user={{ uid: 'u1' }} />);

        fireEvent.click(screen.getByRole('button', { name: 'FOCO' }));
        await act(async () => { resolvePrefs({ executionMode: 'normal' }); await Promise.resolve(); });

        expect(screen.getByTestId('workout-execution-page')).toHaveAttribute('data-focus-mode', 'true');
    });
});
