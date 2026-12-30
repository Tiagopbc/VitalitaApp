/**
 * RestTimer.jsx
 * Modal de cronômetro de descanso interativo com indicador de progresso circular.
 * Suporta play/pause, ajuste de tempo e conclusão em segundo plano (via diferença de timestamp).
 */
import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw, X, Minus, Plus, Timer } from 'lucide-react';
import { createPortal } from 'react-dom';
import { TickRing } from './TickRing';
import {
    primeRestAudio,
    playRestCompleteSound,
    ensureNotificationPermission,
    notifyRestComplete
} from '../../utils/restTimerAlerts';
import { warmRestPushSubscription } from '../../services/restPushService';
import { useRestPushSchedule } from '../../hooks/rest-timer/useRestPushSchedule';
import { useResumeRestAudio } from '../../hooks/rest-timer/useResumeRestAudio';

export function RestTimer({ initialTime = 90, onComplete, isOpen, onClose, onDurationChange, autoStartTimer, onAutoStartChange }) {
    const [status, setStatus] = useState('idle'); // ocioso, rodando, pausado, completo
    const [timeLeft, setTimeLeft] = useState(initialTime);
    const {
        pushHint,
        isIOS,
        clearFailureHint,
        settlePermission,
        scheduleBackgroundPush,
        cancelScheduledPush,
        handOffToScheduledPush,
        lastFailureReasonRef
    } = useRestPushSchedule();

    // Refs para temporização precisa
    const endTimeRef = useRef(null);
    const intervalRef = useRef(null);

    /**
     * Reagenda com o tempo que ainda resta. `endTimeRef` só existe enquanto o
     * timer corre, então pausado ou concluído isto não faz nada — e ler dali,
     * em vez de `timeLeft`, evita agendar com um valor de closure vencido.
     */
    const rescheduleFromRemaining = () => {
        if (!endTimeRef.current) return;
        const remaining = Math.round((endTimeRef.current - Date.now()) / 1000);
        if (remaining > 0) scheduleBackgroundPush(remaining);
    };

    useResumeRestAudio(isOpen);

    // Helper de vibração
    const vibrate = (pattern) => {
        if (navigator.vibrate) {
            navigator.vibrate(pattern);
        }
    };

    // Helper para formatar tempo M:SS
    const formatTime = (seconds) => {
        const m = Math.floor(seconds / 60);
        const s = (seconds % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    };

    // Inicializar e Início Automático
    useEffect(() => {
        let active = true;
        if (isOpen) {
            // Abrir o timer é um gesto do usuário: prepara áudio, permissão de
            // notificação e a assinatura de push (a primeira pode levar
            // segundos; aquecida aqui, o agendamento vira uma requisição só).
            primeRestAudio();
            ensureNotificationPermission()
                .then(async (granted) => {
                    // Resposta que chega com o timer já fechado não vale para o próximo.
                    if (active) settlePermission();
                    if (!granted) return;
                    await warmRestPushSubscription();
                    /*
                     * O timer arranca em paralelo ao prompt do navegador, então
                     * o agendamento inicial pode ter tropeçado na permissão que
                     * o usuário só concedeu agora. Sem refazê-lo, o primeiro
                     * descanso fica sem push. Só reagenda se a recusa foi
                     * mesmo por permissão: nos outros casos o agendamento
                     * inicial vale e repetir seria publicar no QStash à toa.
                     */
                    if (lastFailureReasonRef.current === 'permission') {
                        rescheduleFromRemaining();
                    }
                })
                .catch(() => undefined);

            // Only start if explicitly idle (prevents restart on re-renders)
            if (status === 'idle') {
                setTimeout(() => {
                    setStatus('running');
                    vibrate(50);
                }, 0);
            }
        } else {
            // Reset state when closing, so it's ready for next time
            setTimeout(() => {
                setStatus('idle');
                setTimeLeft(initialTime);
                // O aviso é do agendamento deste descanso: não sobra para o próximo.
                clearFailureHint();
                if (intervalRef.current) clearInterval(intervalRef.current);
            }, 0);
        }
        return () => { active = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen]); // Removed initialTime dependency to prevent reset on adjust

    // Lógica do Cronômetro com Correção de Drift
    useEffect(() => {
        if (status === 'running') {
            // Agenda o alerta de segundo plano já no início (app ativo).
            scheduleBackgroundPush(timeLeft);

            if (!endTimeRef.current) {
                endTimeRef.current = Date.now() + (timeLeft * 1000);
            } else {
                // If timeLeft changed significantly (manual adjust), we might need to re-sync
                // BUT our adjustTime logic handles endTimeRef update.
            }

            intervalRef.current = setInterval(() => {
                const now = Date.now();
                const remainingRaw = Math.ceil((endTimeRef.current - now) / 1000);
                const remaining = Math.max(0, remainingRaw);

                setTimeLeft(remaining);

                if (remaining <= 0) {
                    setStatus('complete');
                    vibrate([200, 100, 200, 100, 200]);
                    playRestCompleteSound();
                    // Com o app em segundo plano/tela bloqueada, o alerta visível
                    // é a notificação do sistema: o push, se foi agendado, e o
                    // alerta local só na falta dele. Soltar o messageId impede o
                    // efeito de status de cancelar o push: o timer local acaba
                    // antes do horário agendado no QStash, então cancelar aqui
                    // tiraria o único aviso.
                    if (document.visibilityState === 'hidden' && !handOffToScheduledPush()) {
                        notifyRestComplete();
                    }
                    clearInterval(intervalRef.current);
                    endTimeRef.current = null;
                    if (onComplete) onComplete();
                }
            }, 100);
        } else {
            clearInterval(intervalRef.current);
            endTimeRef.current = null;
            // Pausado, fechado ou concluído: nenhum push deve ficar pendente.
            cancelScheduledPush();
        }

        return () => clearInterval(intervalRef.current);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [status]); // Removed timeLeft from dependency to avoid loop, though Logic is fine

    const handlePlayPause = () => {
        if (status === 'running') {
            vibrate(10);
            setStatus('paused');
        } else {
            vibrate(30);
            primeRestAudio();
            setStatus('running');
        }
    };

    const handleReset = () => {
        vibrate(50);
        setStatus('running'); // Auto-start
        setTimeLeft(initialTime);
        endTimeRef.current = null; // Will be recalculated in useEffect
        // Se já estava rodando, o efeito de status não reexecuta: ressincroniza aqui.
        if (status === 'running') {
            endTimeRef.current = Date.now() + (initialTime * 1000);
            scheduleBackgroundPush(initialTime);
        }
    };

    const adjustTime = (amount) => {
        // Update Padrao (Global) if handler provided
        if (onDurationChange) {
            const newStandard = Math.max(10, initialTime + amount); // Min 10s default
            onDurationChange(newStandard);
        }

        // Update Current Local Time
        setTimeLeft(prev => {
            const newVal = Math.max(0, prev + amount);
            // Se rodando, precisamos ajustar o endTimeRef
            if (status === 'running') {
                endTimeRef.current = Date.now() + (newVal * 1000);
            }
            return newVal;
        });

        // Ajuste é ação em primeiro plano: reagenda o push com o novo tempo.
        if (status === 'running') {
            scheduleBackgroundPush(Math.max(0, timeLeft + amount));
        }


        if (status === 'complete' && timeLeft + amount > 0) {
            setStatus('idle');
        }
    };


    const modalContent = (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 animate-in fade-in duration-300">
            {/* Cartão Principal */}
            <div className="w-full max-w-[340px] bg-[#071226] rounded-[32px] border border-slate-800 shadow-2xl overflow-hidden relative flex flex-col items-center"
                onClick={e => e.stopPropagation()}>

                {/* Cabeçalho */}
                <div className="pt-8 pb-6 flex flex-col items-center gap-5">
                    <div className="flex items-center gap-2 text-white/90">
                        <Timer size={16} className="text-cyan-400" />
                        <span className="text-sm font-medium tracking-wide">Tempo de Descanso</span>
                    </div>

                    {/* Checkbox Auto-Start: numa pílula abaixo do título, antes do anel e dos controles */}
                    {onAutoStartChange !== undefined && (
                        <label className="flex items-center gap-3 px-4 py-2 rounded-full bg-slate-800/40 border border-slate-700/50 cursor-pointer group">
                            <div className="relative flex items-center justify-center">
                                <input 
                                    type="checkbox" 
                                    className="peer appearance-none w-5 h-5 border-2 border-slate-700 rounded md:rounded bg-slate-800/50 checked:bg-cyan-500 checked:border-cyan-500 transition-all cursor-pointer"
                                    checked={autoStartTimer}
                                    onChange={(e) => onAutoStartChange(e.target.checked)}
                                />
                                <svg 
                                    className="absolute w-3 h-3 text-[#071226] opacity-0 peer-checked:opacity-100 transition-opacity pointer-events-none" 
                                    viewBox="0 0 24 24" 
                                    fill="none" 
                                    stroke="currentColor" 
                                    strokeWidth="4" 
                                    strokeLinecap="round" 
                                    strokeLinejoin="round"
                                >
                                    <polyline points="20 6 9 17 4 12" />
                                </svg>
                            </div>
                            <span className="text-xs font-semibold text-slate-400 group-hover:text-slate-300 transition-colors select-none">
                                Iniciar timer ao concluir série
                            </span>
                        </label>
                    )}
                </div>

                {/* Aviso: este descanso não será anunciado em segundo plano */}
                {pushHint && (
                    <div
                        role="status"
                        className="mx-5 mb-2 px-4 py-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200/90 text-xs leading-relaxed"
                    >
                        {pushHint === 'ios-install' && (
                            <>
                                Para receber o aviso com o app fechado ou a tela bloqueada,
                                instale pelo <span className="font-semibold">Safari</span>:
                                toque em Compartilhar → <span className="font-semibold">Adicionar à Tela de Início</span>.
                            </>
                        )}
                        {pushHint === 'permission' && (
                            <>
                                As notificações estão bloqueadas. Libere-as para o Vitalità
                                {isIOS
                                    ? <> em <span className="font-semibold">Ajustes → Notificações</span> </>
                                    : ' nos ajustes do navegador '}
                                para ser avisado com o app fechado ou a tela bloqueada.
                            </>
                        )}
                        {pushHint === 'unavailable' && (
                            <>
                                Não foi possível agendar o aviso em segundo plano.
                                <span className="font-semibold"> Mantenha esta tela aberta</span> para
                                ouvir o alerta no fim do descanso.
                            </>
                        )}
                    </div>
                )}

                {/* Anel de 60 marcas: as acesas são o tempo que falta. */}
                <div className="my-6">
                    <TickRing fraction={initialTime > 0 ? timeLeft / initialTime : 0} complete={status === 'complete'}>
                        <span className={`font-mono text-5xl font-bold tracking-tight ${status === 'complete' ? 'text-emerald-400' : 'text-white'}`}>
                            {formatTime(timeLeft)}
                        </span>
                        <span className="mt-1 text-xs text-slate-400">de {formatTime(initialTime)}</span>
                    </TickRing>
                </div>

                {/* Área de Controles */}
                <div className="w-full px-6 pb-8 flex flex-col items-center gap-6">
                    {/* Play/Reset */}
                    <div className="flex items-center gap-5">
                        <button
                            onClick={handlePlayPause}
                            aria-label={status === 'running' ? 'Pausar descanso' : 'Iniciar descanso'}
                            className={`w-20 h-20 rounded-full flex items-center justify-center text-[#071226] transition-all duration-200 hover:scale-105 active:scale-95
                                ${status === 'complete' ? 'bg-emerald-500' : 'bg-[#22c9e8]'}`}
                        >
                            {status === 'running' ? <Pause size={32} fill="currentColor" /> : <Play size={32} fill="currentColor" className="ml-1" />}
                        </button>

                        <button
                            onClick={handleReset}
                            aria-label="Reiniciar descanso"
                            className="w-14 h-14 rounded-full bg-slate-800/80 border border-slate-700 text-slate-400 flex items-center justify-center hover:bg-slate-700 hover:text-white transition-all active:scale-95"
                        >
                            <RotateCcw size={22} />
                        </button>
                    </div>

                    {/* Ajustar Tempo */}
                    <div className="flex items-center gap-3 bg-[#0c1a33] p-1.5 rounded-2xl border border-slate-800/60 shadow-inner">
                        <button
                            onClick={() => adjustTime(-10)}
                            aria-label="Diminuir 10 segundos"
                            className="w-10 h-10 rounded-xl bg-slate-800/50 flex items-center justify-center text-slate-400 hover:bg-slate-700 hover:text-white transition-all active:scale-95"
                        >
                            <Minus size={18} />
                        </button>
                        <span className="text-xs font-semibold text-slate-400 px-2 min-w-[80px] text-center">
                            Padrão: {formatTime(initialTime)}
                        </span>
                        <button
                            onClick={() => adjustTime(10)}
                            aria-label="Aumentar 10 segundos"
                            className="w-10 h-10 rounded-xl bg-slate-800/50 flex items-center justify-center text-slate-400 hover:bg-slate-700 hover:text-white transition-all active:scale-95"
                        >
                            <Plus size={18} />
                        </button>
                    </div>

                    {/* Botão Fechar */}
                    <button
                        onClick={onClose}
                        className="w-full py-4 rounded-2xl bg-[#13223f] text-slate-300 font-bold tracking-wide hover:bg-slate-700 hover:text-white transition-all active:scale-98 text-sm"
                    >
                        Fechar
                    </button>
                </div>
            </div>
        </div>
    );

    if (!isOpen) return null;

    return createPortal(modalContent, document.body);
}
