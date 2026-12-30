/**
 * RestTimer.test.jsx
 * Cobre a coordenação entre o push de segundo plano e os alertas locais —
 * a lógica mais delicada do timer e, até aqui, a única verificável apenas à
 * mão num iPhone com a tela bloqueada.
 *
 * O ponto central: os dois mecanismos cobrem casos OPOSTOS, não redundantes.
 * O alerta local vive dentro do setInterval, que congela com o app suspenso;
 * o push cobre exatamente essa janela. Por isso cancelar um sem garantir o
 * outro deixa o descanso terminar em silêncio — é o que estes casos travam.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';

vi.mock('../../services/restPushService', () => ({
    scheduleRestPush: vi.fn(),
    cancelRestPush: vi.fn(),
    warmRestPushSubscription: vi.fn().mockResolvedValue(true),
    MIN_PUSH_DELAY_SECONDS: 5
}));

vi.mock('../../services/pushDiagnostics', () => ({
    describePushContext: vi.fn()
}));

vi.mock('../../utils/restTimerAlerts', () => ({
    primeRestAudio: vi.fn(),
    playRestCompleteSound: vi.fn(),
    ensureNotificationPermission: vi.fn().mockResolvedValue(true),
    notifyRestComplete: vi.fn()
}));

import { RestTimer } from './RestTimer';
import { scheduleRestPush, cancelRestPush, warmRestPushSubscription } from '../../services/restPushService';
import { describePushContext } from '../../services/pushDiagnostics';
import { primeRestAudio, playRestCompleteSound, ensureNotificationPermission, notifyRestComplete } from '../../utils/restTimerAlerts';

const agendado = (messageId = 'msg-1') => Promise.resolve({ messageId, reason: null });
const recusado = (reason) => Promise.resolve({ messageId: null, reason });

function setVisibility(state) {
    Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => state
    });
}

/** Permissão que o navegador reporta (o jsdom não tem `Notification`). */
const setPermissao = (permission) => vi.stubGlobal('Notification', { permission });

/** Renderiza o timer já rodando (o start real acontece num setTimeout(0)). */
async function renderRodando(props = {}) {
    const utils = render(
        <RestTimer
            initialTime={90}
            isOpen
            onComplete={vi.fn()}
            onClose={vi.fn()}
            {...props}
        />
    );
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    return utils;
}

describe('RestTimer — push de segundo plano', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers();
        setVisibility('visible');
        scheduleRestPush.mockReturnValue(agendado());
        describePushContext.mockReturnValue({ isIOS: false, reason: null });
        // Padrão: permissão já concedida antes de abrir o timer. Os casos que
        // exercitam o prompt sobrescrevem isto.
        setPermissao('granted');
        ensureNotificationPermission.mockResolvedValue(true);
        warmRestPushSubscription.mockResolvedValue(true);
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        setVisibility('visible');
    });

    it('agenda o push com a duração do descanso ao iniciar', async () => {
        await renderRodando({ initialTime: 90 });

        expect(scheduleRestPush).toHaveBeenCalledWith(90);
    });

    // O backend recusa abaixo de MIN_DELAY_SECONDS; chamar seria garantir um
    // 400. Nesses descansos o alerta local basta, porque ninguém sai do app.
    it('não agenda push em descanso abaixo do piso do backend', async () => {
        await renderRodando({ initialTime: 3 });

        expect(scheduleRestPush).not.toHaveBeenCalled();
    });

    it('cancela o push ao pausar o descanso', async () => {
        await renderRodando();

        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Pausar descanso' }));
        });

        expect(cancelRestPush).toHaveBeenCalledWith('msg-1');
    });

    /*
     * Existiu uma janela que cancelava o push nos últimos 5s com o app à
     * vista, para evitar aviso duplicado. Ela foi removida por decisão: quem
     * bloqueasse a tela dentro dela ficava sem push E sem alerta local (o
     * setInterval congela), ou seja, silêncio total — a única falha que o
     * usuário não tem como contornar.
     *
     * Os três casos abaixo cobrem as condições que a janela testava, agora
     * todos com o mesmo veredito: o push sobrevive até o fim do descanso.
     */
    it.each([
        ['app visível, descanso longo', 90, 85_500, 'visible'],
        ['app oculto, descanso longo', 90, 85_500, 'hidden'],
        ['descanso curto', 20, 15_500, 'visible']
    ])('não cancela o push ao se aproximar do fim (%s)', async (_caso, inicial, avanco, visibilidade) => {
        await renderRodando({ initialTime: inicial });
        setVisibility(visibilidade);

        await act(async () => { await vi.advanceTimersByTimeAsync(avanco); });

        expect(cancelRestPush).not.toHaveBeenCalled();
    });

    /*
     * Dois agendamentos em voo ao mesmo tempo — reiniciar ou ajustar o tempo
     * logo depois de iniciar. A resposta atrasada do pedido VELHO não pode se
     * dar por atual: se ela limpar o aviso de falha do pedido novo e gravar o
     * próprio messageId (que o cancelamento correspondente já derrubou), o
     * usuário fica sem push vivo E sem o aviso para manter a tela aberta.
     */
    it('ignora a resposta atrasada de um agendamento já superado', async () => {
        let resolverVelho;
        let resolverNovo;
        scheduleRestPush
            .mockReturnValueOnce(new Promise((resolve) => { resolverVelho = resolve; }))
            .mockReturnValueOnce(new Promise((resolve) => { resolverNovo = resolve; }));

        await renderRodando({ initialTime: 90 });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Reiniciar descanso' }));
        });

        // O pedido novo falha: o aviso precisa aparecer.
        await act(async () => {
            resolverNovo({ messageId: null, reason: 'server' });
            await vi.advanceTimersByTimeAsync(0);
        });
        expect(screen.getByRole('status')).toHaveTextContent(/Mantenha esta tela aberta/i);

        // E só então o velho responde com sucesso, tarde demais.
        await act(async () => {
            resolverVelho({ messageId: 'velho', reason: null });
            await vi.advanceTimersByTimeAsync(0);
        });

        expect(screen.getByRole('status')).toHaveTextContent(/Mantenha esta tela aberta/i);
        expect(cancelRestPush).toHaveBeenCalledWith('velho');
    });

    // O iOS pode congelar a requisição de agendamento e resolvê-la só quando o
    // app volta — depois de o timer já ter sido pausado. O messageId que chega
    // atrasado precisa se cancelar sozinho, senão dispara um push fantasma.
    it('cancela agendamento que só responde depois do cancelamento', async () => {
        let resolverAgendamento;
        scheduleRestPush.mockReturnValue(new Promise((resolve) => {
            resolverAgendamento = resolve;
        }));
        await renderRodando();

        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Pausar descanso' }));
        });
        await act(async () => {
            resolverAgendamento({ messageId: 'atrasado', reason: null });
            await vi.advanceTimersByTimeAsync(0);
        });

        expect(cancelRestPush).toHaveBeenCalledWith('atrasado');
    });
});

describe('RestTimer — aviso de falha silenciosa', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers();
        setVisibility('visible');
        scheduleRestPush.mockReturnValue(agendado());
        describePushContext.mockReturnValue({ isIOS: false, reason: null });
        // Padrão: permissão já concedida antes de abrir o timer. Os casos que
        // exercitam o prompt sobrescrevem isto.
        setPermissao('granted');
        ensureNotificationPermission.mockResolvedValue(true);
        warmRestPushSubscription.mockResolvedValue(true);
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        setVisibility('visible');
    });

    it('não mostra aviso nenhum quando o agendamento dá certo', async () => {
        await renderRodando();

        expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    // Backend fora, QStash recusando ou sem rede: o descanso vai terminar sem
    // aviso se o usuário sair do app, e ele precisa saber disso ANTES.
    it('orienta a manter a tela aberta quando o agendamento falha no servidor', async () => {
        scheduleRestPush.mockReturnValue(recusado('server'));

        await renderRodando();

        expect(screen.getByRole('status')).toHaveTextContent(/Mantenha esta tela aberta/i);
    });

    it('orienta a manter a tela aberta quando a requisição não completa', async () => {
        scheduleRestPush.mockReturnValue(recusado('network'));

        await renderRodando();

        expect(screen.getByRole('status')).toHaveTextContent(/Mantenha esta tela aberta/i);
    });

    // O caminho para liberar depende de onde o app roda: no iPhone o app
    // instalado tem entrada própria nos Ajustes, fora do navegador.
    it.each([
        ['no iPhone', true, /Vitalità em Ajustes → Notificações para ser/i],
        ['fora do iPhone', false, /Vitalità nos ajustes do navegador para ser/i]
    ])('com a permissão negada, diz onde liberar %s', async (_caso, isIOS, texto) => {
        describePushContext.mockReturnValue({ isIOS, reason: null });
        setPermissao('denied');
        ensureNotificationPermission.mockResolvedValue(false);
        scheduleRestPush.mockReturnValue(recusado('permission'));

        await renderRodando();

        expect(screen.getByRole('status')).toHaveTextContent(/notificações estão bloqueadas/i);
        expect(screen.getByRole('status')).toHaveTextContent(texto);
    });

    // Com o pedido na tela nada foi bloqueado ainda: o aviso espera a resposta.
    it.each([
        ['negado', 'denied', /notificações estão bloqueadas/i],
        ['fechado sem resposta', 'default', /Mantenha esta tela aberta/i]
    ])('só avisa depois que o pedido de permissão é %s', async (_caso, resposta, texto) => {
        let responder;
        setPermissao('default');
        ensureNotificationPermission.mockReturnValue(new Promise((resolve) => { responder = resolve; }));
        scheduleRestPush.mockReturnValue(recusado('permission'));

        await renderRodando();
        expect(screen.queryByRole('status')).not.toBeInTheDocument();

        await act(async () => {
            setPermissao(resposta);
            responder(false);
            await vi.advanceTimersByTimeAsync(0);
        });

        expect(screen.getByRole('status')).toHaveTextContent(texto);
        expect(scheduleRestPush).toHaveBeenCalledTimes(1);
    });

    /*
     * O timer arranca em paralelo ao prompt de permissão do navegador, então o
     * primeiro agendamento pode falhar com 'permission' enquanto o usuário
     * ainda decide. Se ele conceder, o descanso precisa ganhar seu push, sem
     * nunca ter mostrado o aviso de "bloqueadas".
     * É o primeiro descanso de quem acabou de instalar: a pior hora para errar.
     */
    it('reagenda o push quando a permissão é concedida com o timer já rodando', async () => {
        let concederPermissao;
        setPermissao('default');
        ensureNotificationPermission.mockReturnValue(new Promise((resolve) => {
            concederPermissao = resolve;
        }));
        scheduleRestPush
            .mockReturnValueOnce(recusado('permission'))
            .mockReturnValueOnce(agendado('depois-da-permissao'));

        await renderRodando({ initialTime: 90 });
        expect(screen.queryByRole('status')).not.toBeInTheDocument();

        await act(async () => {
            setPermissao('granted');
            concederPermissao(true);
            await vi.advanceTimersByTimeAsync(0);
        });

        expect(scheduleRestPush).toHaveBeenCalledTimes(2);
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    /*
     * Permissão já concedida antes de abrir: o agendamento inicial vale, e
     * refazê-lo seria uma segunda publicação no QStash à toa.
     *
     * O aquecimento da assinatura precisa demorar neste caso, senão o teste
     * não prova nada: resolvendo na hora, ele termina antes de o timer sequer
     * começar, e aí nem existe agendamento para duplicar. Em produção a
     * primeira inscrição no serviço de push leva segundos — é justamente
     * quando a guarda de motivo faz diferença.
     */
    it('não reagenda quando a permissão já estava concedida', async () => {
        let concluirAquecimento;
        warmRestPushSubscription.mockReturnValue(new Promise((resolve) => {
            concluirAquecimento = resolve;
        }));

        await renderRodando({ initialTime: 90 });
        expect(scheduleRestPush).toHaveBeenCalledTimes(1);

        await act(async () => {
            concluirAquecimento(true);
            await vi.advanceTimersByTimeAsync(0);
        });

        expect(scheduleRestPush).toHaveBeenCalledTimes(1);
    });

    // 'below-min-delay' é resultado esperado, não falha: avisar aqui treinaria
    // o usuário a ignorar o banner.
    it('fica calado quando o motivo é o descanso ser curto demais', async () => {
        scheduleRestPush.mockReturnValue(recusado('below-min-delay'));

        await renderRodando();

        expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    // Sem o PWA instalado nenhum agendamento vai funcionar: essa mensagem
    // descreve a causa raiz e é acionável, então não pode ser sobrescrita.
    it('preserva o aviso de instalação do iOS mesmo com falha de agendamento', async () => {
        describePushContext.mockReturnValue({ isIOS: true, reason: 'ios-not-standalone' });
        scheduleRestPush.mockReturnValue(recusado('permission'));

        await renderRodando();

        expect(screen.getByRole('status')).toHaveTextContent(/Adicionar à Tela de Início/i);
    });

    // O aviso descreve o agendamento DESTE descanso: ao reabrir o timer, a
    // falha do descanso anterior não pode aparecer antes do novo agendamento.
    it('ao reabrir, não mostra o aviso da falha do descanso anterior', async () => {
        scheduleRestPush.mockReturnValue(recusado('server'));
        const { rerender } = await renderRodando();
        expect(screen.getByRole('status')).toHaveTextContent(/Mantenha esta tela aberta/i);

        rerender(<RestTimer initialTime={90} isOpen={false} onComplete={vi.fn()} onClose={vi.fn()} />);
        await act(async () => { await vi.advanceTimersByTimeAsync(0); });

        // O novo agendamento fica pendente: o que aparecer agora é resto do anterior.
        scheduleRestPush.mockReturnValue(new Promise(() => {}));
        rerender(<RestTimer initialTime={90} isOpen onComplete={vi.fn()} onClose={vi.fn()} />);
        await act(async () => { await vi.advanceTimersByTimeAsync(0); });

        expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });
});

describe('RestTimer — alertas locais', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers();
        setVisibility('visible');
        scheduleRestPush.mockReturnValue(agendado());
        describePushContext.mockReturnValue({ isIOS: false, reason: null });
        // Padrão: permissão já concedida antes de abrir o timer. Os casos que
        // exercitam o prompt sobrescrevem isto.
        setPermissao('granted');
        ensureNotificationPermission.mockResolvedValue(true);
        warmRestPushSubscription.mockResolvedValue(true);
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        setVisibility('visible');
    });

    // O iOS suspende o AudioContext em segundo plano e não o retoma sozinho:
    // sem este retorno, o bipe de fim de descanso ficava mudo para sempre
    // depois da primeira saída do app.
    it('retoma o áudio ao voltar do segundo plano', async () => {
        await renderRodando();
        primeRestAudio.mockClear();

        setVisibility('hidden');
        await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
        expect(primeRestAudio).not.toHaveBeenCalled();

        setVisibility('visible');
        await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
        expect(primeRestAudio).toHaveBeenCalled();
    });

    it('toca o alerta local ao fim do descanso', async () => {
        await renderRodando({ initialTime: 20 });

        await act(async () => { await vi.advanceTimersByTimeAsync(20_100); });

        expect(playRestCompleteSound).toHaveBeenCalled();
    });

    /*
     * Fora da tela, com push agendado, o push é o único aviso. O iOS ignora a
     * `tag` (WebKit 258922), então somar o alerta local empilha duas
     * notificações. E o push não pode ser cancelado aqui: o timer local acaba
     * antes do horário agendado no QStash, e cancelar sem o alerta local seria
     * descanso terminando em silêncio.
     */
    it('fora da tela, com push agendado, deixa o aviso só com o push', async () => {
        const { unmount } = await renderRodando({ initialTime: 20 });
        setVisibility('hidden');

        await act(async () => { await vi.advanceTimersByTimeAsync(20_100); });
        unmount();

        expect(notifyRestComplete).not.toHaveBeenCalled();
        expect(cancelRestPush).not.toHaveBeenCalled();
    });

    // Sem push garantido, o alerta local é o único aviso possível.
    it.each([
        ['recusado pelo servidor', () => recusado('server')],
        ['sem resposta até o fim do descanso', () => new Promise(() => {})]
    ])('fora da tela, com agendamento %s, dispara o alerta local', async (_caso, agendamento) => {
        scheduleRestPush.mockImplementation(agendamento);
        await renderRodando({ initialTime: 20 });
        setVisibility('hidden');

        await act(async () => { await vi.advanceTimersByTimeAsync(20_100); });

        expect(notifyRestComplete).toHaveBeenCalledTimes(1);
    });

    it('com o app à vista, não dispara alerta local e cancela o push pendente', async () => {
        await renderRodando({ initialTime: 20 });

        await act(async () => { await vi.advanceTimersByTimeAsync(20_100); });

        expect(notifyRestComplete).not.toHaveBeenCalled();
        expect(cancelRestPush).toHaveBeenCalledWith('msg-1');
    });

    it('os ajustes de tempo têm nome acessível', async () => {
        await renderRodando();
        expect(screen.getByRole('button', { name: 'Diminuir 10 segundos' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Aumentar 10 segundos' })).toBeInTheDocument();
    });
});


describe('RestTimer — iniciar ao concluir série', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers();
        setVisibility('visible');
        scheduleRestPush.mockReturnValue(agendado());
        describePushContext.mockReturnValue({ isIOS: false, reason: null });
        setPermissao('granted');
        ensureNotificationPermission.mockResolvedValue(true);
        warmRestPushSubscription.mockResolvedValue(true);
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        setVisibility('visible');
    });

    // A opção fica junto do título, antes do anel e dos controles do descanso.
    it('mostra a caixa logo abaixo do título, antes dos controles', async () => {
        await renderRodando({ autoStartTimer: true, onAutoStartChange: vi.fn() });

        const titulo = screen.getByText('Tempo de Descanso');
        const caixa = screen.getByRole('checkbox', { name: 'Iniciar timer ao concluir série' });
        const controle = screen.getByRole('button', { name: /Pausar descanso|Iniciar descanso/ });

        expect(titulo.compareDocumentPosition(caixa) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(caixa.compareDocumentPosition(controle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    // Respiro entre título e caixa (16/11/2026): a opção vira uma pílula
    // separada do título e com mais folga antes do anel.
    it('separa a caixa do título numa pílula, com folga antes do anel', async () => {
        await renderRodando({ autoStartTimer: true, onAutoStartChange: vi.fn() });

        const caixa = screen.getByRole('checkbox', { name: 'Iniciar timer ao concluir série' });
        const pilula = caixa.closest('label');
        const cabecalho = pilula.parentElement;

        expect(pilula.className).toContain('rounded-full');
        expect(pilula.className).toContain('bg-slate-800/40');
        expect(pilula.className).toContain('border-slate-700/50');
        expect(cabecalho.className).toContain('gap-5');
        expect(cabecalho.className).toContain('pb-6');
    });

    it('a caixa continua ligando e desligando a opção', async () => {
        const onAutoStartChange = vi.fn();
        await renderRodando({ autoStartTimer: true, onAutoStartChange });

        const caixa = screen.getByRole('checkbox', { name: 'Iniciar timer ao concluir série' });
        expect(caixa).toBeChecked();
        fireEvent.click(caixa);
        expect(onAutoStartChange).toHaveBeenCalledWith(false);
    });

    it('sem quem controle a opção, a caixa não aparece', async () => {
        await renderRodando();
        expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    });
});
