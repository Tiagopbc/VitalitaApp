import { useEffect, useMemo, useRef, useState } from 'react';
import { scheduleRestPush, cancelRestPush, MIN_PUSH_DELAY_SECONDS } from '../../services/restPushService';
import { describePushContext } from '../../services/pushDiagnostics';

/** Traduz a recusa por permissão conforme a resposta do usuário ao pedido. */
function resolveFailureHint(failureHint, permission) {
    if (failureHint !== 'permission') return failureHint;
    if (permission === 'denied') return 'permission';
    // Pedido fechado sem resposta: não está bloqueado, mas também não há push.
    if (permission === 'default') return 'unavailable';
    // Ainda perguntando, ou acabou de conceder e o push está sendo reagendado.
    return null;
}

/**
 * Agendamento do push de descanso no servidor (Web Push via QStash) e o aviso
 * de quando ele não vai chegar. Movido do RestTimer sem mudança de lógica; o
 * relógio do descanso continua no componente. Antes de mexer, leia o skill
 * `push-descanso`: o comportamento só é validável em iPhone com a tela
 * bloqueada.
 */
export function useRestPushSchedule() {
    /*
     * Aviso quando o descanso não vai ser anunciado em segundo plano. Dois
     * gatilhos: o contexto de instalação (iOS fora da tela de início nunca
     * recebe push) e a falha real do agendamento (backend fora, sem rede,
     * permissão negada). O segundo é o que evitava passar batido: com o app
     * suspenso o `setInterval` do RestTimer congela e NENHUM alerta local dispara,
     * então um agendamento que falhou significa descanso terminando em
     * silêncio — o usuário precisa saber para manter a tela aberta.
     *
     * Valores: null | 'ios-install' | 'permission' | 'unavailable'.
     */
    const [failureHint, setFailureHint] = useState(null);

    /*
     * Resposta ao pedido de permissão; null enquanto ele está na tela. O
     * agendamento corre em paralelo ao pedido e é recusado com 'permission'
     * antes de o usuário responder, então a recusa sozinha não quer dizer
     * bloqueio: só vira aviso depois da resposta.
     */
    const [permission, setPermission] = useState(null);

    // No iOS, push só funciona em PWA instalado pela tela de início do
    // Safari. É fato do ambiente, então é derivado (antes era setState no
    // efeito de abertura).
    const { isIOS, needsIosInstall } = useMemo(() => {
        const ctx = describePushContext();
        return { isIOS: ctx.isIOS, needsIosInstall: ctx.isIOS && ctx.reason === 'ios-not-standalone' };
    }, []);

    // 'ios-install' descreve a causa raiz e tem precedência: sem o PWA
    // instalado nenhum agendamento vai funcionar, então não deixe uma falha
    // subsequente trocar essa mensagem por uma menos acionável.
    const pushHint = needsIosInstall ? 'ios-install' : resolveFailureHint(failureHint, permission);
    const applyPushHint = (next) => {
        setFailureHint(next);
    };

    /*
     * Estratégia do push (a prova de suspensão do iOS): o agendamento no
     * servidor acontece SEMPRE com o app ativo — ao iniciar/retomar/ajustar o
     * timer — nunca no evento de ir para segundo plano (o iOS congela o JS
     * antes de o pedido completar). Se o usuário sair do app, o push já está
     * agendado e o sistema entrega na hora certa.
     *
     * O push NÃO é cancelado ao se aproximar do fim, nem com o app à vista.
     * Existiu uma janela de 5s que fazia isso para evitar aviso duplicado, e
     * ela custava caro demais: bastava bloquear a tela dentro desses 5s para
     * o push já ter sido cancelado e o `setInterval` congelar logo em seguida
     * — descanso terminando em silêncio absoluto, que é a única falha que não
     * dá para o usuário contornar. O cancelamento segue valendo para pausa,
     * ajuste, fechamento e desmontagem — nesses casos o descanso deixou de
     * existir.
     *
     * A `tag` compartilhada entre push e alerta local não evita duplicata no
     * iOS, que a ignora e empilha as duas notificações (WebKit 258922). Quem
     * evita é o fim do descanso fora da tela, que só usa o alerta local se não
     * houver push agendado.
     *
     * A contabilidade é por pedido, não por estado compartilhado: cada
     * agendamento leva um número de série, e só o mais recente pode mexer no
     * messageId e no aviso. Uma resposta atrasada — de um pedido cancelado ou
     * superado por outro — se cancela sozinha e não toca em mais nada. Um
     * booleano `canceled` compartilhado não dava conta: o pedido novo o
     * religava, e aí a resposta do velho se dava por atual, limpando o aviso
     * de falha do novo e gravando um messageId que já tinha sido derrubado.
     */
    const pushStateRef = useRef({ messageId: null, pending: null });
    const requestSeqRef = useRef(0);
    // Motivo da última recusa, para saber se vale reagendar quando a permissão
    // de notificação chega depois do timer já ter começado.
    const lastFailureReasonRef = useRef(null);

    const cancelScheduledPush = () => {
        const state = pushStateRef.current;
        // Invalida tudo que estiver em voo: quem responder depois disto cai no
        // ramo de pedido superado e se cancela lá, em vez de virar órfão.
        requestSeqRef.current += 1;
        state.pending = null;
        if (state.messageId) {
            cancelRestPush(state.messageId);
            state.messageId = null;
        }
    };

    const scheduleBackgroundPush = (seconds) => {
        cancelScheduledPush();
        // Piso alinhado ao backend (MIN_DELAY_SECONDS): abaixo disso o servidor
        // rejeitaria; nesses descansos curtos ficamos só com o alerta local.
        if (!seconds || seconds < MIN_PUSH_DELAY_SECONDS) return;

        const state = pushStateRef.current;
        const seq = requestSeqRef.current;

        const request = scheduleRestPush(seconds);
        state.pending = request;
        request.then(({ messageId, reason }) => {
            if (seq !== requestSeqRef.current) {
                // Pedido superado ou cancelado: o que ele agendou morre aqui,
                // e nada além disso — o estado agora pertence a outro pedido.
                if (messageId) cancelRestPush(messageId);
                return;
            }
            state.pending = null;
            if (!messageId) {
                lastFailureReasonRef.current = reason ?? null;
                // 'below-min-delay' é esperado e já filtrado acima; qualquer
                // outro motivo significa que este descanso não tem aviso em
                // segundo plano, e calar seria mentir para o usuário.
                if (reason && reason !== 'below-min-delay') {
                    applyPushHint(reason === 'permission' ? 'permission' : 'unavailable');
                }
                return;
            }
            lastFailureReasonRef.current = null;
            applyPushHint(null);
            state.messageId = messageId;
        });
    };

    // Cancela push pendente (inclusive em voo) ao desmontar. Bumpar o número
    // de série basta para os pedidos em voo: eles já se cancelam sozinhos no
    // ramo de pedido superado, sem precisar tocar no estado de um componente
    // que não existe mais.
    useEffect(() => {
        const state = pushStateRef.current;
        const seqRef = requestSeqRef;
        return () => {
            seqRef.current += 1;
            state.pending = null;
            if (state.messageId) {
                cancelRestPush(state.messageId);
                state.messageId = null;
            }
        };
    }, []);

    /**
     * No fim do descanso com o app em segundo plano: se há push agendado, ele
     * é o aviso, e soltar o messageId impede que o efeito de status o cancele
     * (o timer local acaba antes do horário agendado no QStash). Devolve
     * `false` quando não há push, para quem chama usar o alerta local.
     */
    const handOffToScheduledPush = () => {
        if (!pushStateRef.current.messageId) return false;
        pushStateRef.current.messageId = null;
        return true;
    };

    return {
        pushHint,
        isIOS,
        clearFailureHint: () => {
            setFailureHint(null);
            setPermission(null);
        },
        settlePermission: () => setPermission(typeof Notification === 'undefined' ? null : Notification.permission),
        scheduleBackgroundPush,
        cancelScheduledPush,
        handOffToScheduledPush,
        lastFailureReasonRef
    };
}
