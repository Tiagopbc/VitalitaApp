
/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getFirestoreDeps } from '../firebaseDb';
import { useAuth } from './AuthContext';

const WorkoutContext = createContext();

async function loadUserService() {
    const { userService } = await import('../services/userService');
    return userService;
}

export function WorkoutProvider({ children }) {
    const { user } = useAuth();
    const uid = user?.uid ?? null;
    // Fora do router de dados, o `navigate` muda de identidade a cada troca de
    // rota. Como dependência do efeito abaixo, isso derrubava e recriava o
    // onSnapshot de users/{uid} em toda navegação — uma leitura nova por troca
    // de tela, mais o getDoc de active_workouts quando há treino ativo. A ref
    // mantém o listener vivo enquanto o usuário for o mesmo.
    const routerNavigate = useNavigate();
    const navigateRef = useRef(routerNavigate);
    useEffect(() => {
        navigateRef.current = routerNavigate;
    }, [routerNavigate]);
    const navigate = useCallback((...args) => navigateRef.current(...args), []);

    // Lógica de Treino Ativo (Persistência)
    const [activeWorkoutId, setActiveWorkoutId] = useState(() => {
        const saved = localStorage.getItem('activeWorkoutId');
        return saved || null;
    });

    const setLocalActiveWorkout = useCallback((id) => {
        setActiveWorkoutId(id);
        localStorage.setItem('activeWorkoutId', id);
    }, []);

    const clearLocalActiveWorkout = useCallback(() => {
        setActiveWorkoutId(null);
        localStorage.removeItem('activeWorkoutId');
    }, []);

    const isExecutePath = () => Boolean(window.location?.pathname?.includes('/execute'));

    // --- SINCRONIZAÇÃO EM TEMPO REAL PARA TREINO ATIVO ---
    useEffect(() => {
        if (!uid) return;
        let unsubscribe = () => {};
        let active = true;

        (async () => {
            const { db, doc, onSnapshot, getDoc } = await getFirestoreDeps();
            if (!active) return;
            unsubscribe = onSnapshot(doc(db, 'users', uid), async (docSnap) => {
            if (docSnap.exists()) {
                const data = docSnap.data();
                const remoteActiveId = data.activeWorkoutId;

                // Sincronizar estado local se diferente
                if (remoteActiveId !== undefined) {
                    // PARADA DE EMERGÊNCIA: Verificar se usuário acabou de sair manualmente
                    const manualExit = sessionStorage.getItem('manual_exit');
                    if (manualExit) {
                        try {
                            if (remoteActiveId) {
                                const userService = await loadUserService();
                                await userService.clearActiveWorkout(uid);
                            }
                        } catch (err) {
                            console.error("Failed to clear active workout after manual exit:", err);
                        } finally {
                            clearLocalActiveWorkout();
                            sessionStorage.removeItem('manual_exit'); // Limpar flag após tratamento
                        }
                        return; // PARE AQUI
                    }

                    // VERIFICAR: Esta sessão realmente existe?
                    // Isso previne "Sessões Fantasmas" de prenderem o usuário em um loop.
                    if (remoteActiveId) {
                        try {
                            const activeRef = doc(db, 'active_workouts', uid);
                            // Não podemos usar await dentro de um listener facilmente sem IIFE.
                            // Melhor fazer uma verificação única.
                            const activeSnap = await getDoc(activeRef);

                            if (activeSnap.exists()) {
                                // É real. Redirecionar.
                                setLocalActiveWorkout(remoteActiveId);
                                if (!isExecutePath()) {
                                    navigate(`/execute/${remoteActiveId}`);
                                }
                            } else {
                                // É um fantasma! Limpar.
                                console.warn("Ghost active session detected. Clearing...");
                                const userService = await loadUserService();
                                await userService.clearActiveWorkout(uid);
                                clearLocalActiveWorkout();
                            }
                        } catch (e) {
                            console.error("Error verifying active session:", e);
                        }
                    } else {
                        // Explicitamente nulo no DB
                        // Se estivermos na URL de execução, provavelmente estamos no processo de finalização
                        // ou a limpeza remota aconteceu antes da local. NÃO forçar saída abrupta.
                        // Apenas se NÃO estivermos em execução que limpamos.
                        // FIX: Use window.location directly to avoid stale closue issues
                        if (!isExecutePath()) {
                            clearLocalActiveWorkout();
                        }
                    }
                }
            }
            });
        })();

        return () => {
            active = false;
            unsubscribe();
        };
    }, [uid, navigate, setLocalActiveWorkout, clearLocalActiveWorkout]);

    const startWorkout = useCallback((id) => {
        setLocalActiveWorkout(id);
        if (user) {
            loadUserService()
                .then(userService => userService.setActiveWorkout(user.uid, id))
                .catch(err => console.error("Failed to set active workout remotely", err));
        }
        navigate(`/execute/${id}`);
    }, [user, navigate, setLocalActiveWorkout]);

    const finishWorkout = useCallback(async () => {
        // Lógica tratada principalmente no WorkoutExecutionPage, mas podemos limpar estado aqui
        clearLocalActiveWorkout();
        navigate('/');
    }, [navigate, clearLocalActiveWorkout]);

    const cancelWorkout = useCallback(() => {
        // Lógica para saída manual/cancelamento
        sessionStorage.setItem('manual_exit', '1');
        clearLocalActiveWorkout();
        if (user) {
            loadUserService()
                .then(userService => userService.clearActiveWorkout(user.uid))
                .catch(console.error);
        }
        navigate('/');
    }, [user, navigate, clearLocalActiveWorkout]);

    const value = useMemo(() => ({
        activeWorkoutId,
        startWorkout,
        finishWorkout,
        cancelWorkout
    }), [activeWorkoutId, startWorkout, finishWorkout, cancelWorkout]);

    return (
        <WorkoutContext.Provider value={value}>
            {children}
        </WorkoutContext.Provider>
    );
}

export function useWorkout() {
    const context = useContext(WorkoutContext);
    if (!context) {
        throw new Error('useWorkout must be used within a WorkoutProvider');
    }
    return context;
}
