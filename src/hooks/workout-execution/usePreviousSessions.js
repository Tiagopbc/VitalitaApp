import { useCallback, useEffect, useRef } from 'react';
import { SESSION_LIMITS, workoutService } from '../../services/workoutService';

// Teto só para o caso raro de finalizar antes de a leitura terminar.
const FINISH_WAIT_MS = 4000;

/**
 * Sessões anteriores ao treino em andamento, lidas quando ele abre. Ler antes
 * de finalizar resolve duas coisas: sem internet o fim do treino não espera a
 * rede, e o treino recém-salvo nunca aparece no próprio histórico.
 *
 * Devolve `getPreviousSessions()`, que resolve com a lista (mais nova primeiro)
 * ou `null` se não deu para carregar.
 */
export function usePreviousSessions(userId) {
    const loadRef = useRef(null);

    useEffect(() => {
        loadRef.current = userId
            ? workoutService.getRecentSessions(userId, SESSION_LIMITS.achievementCheck).catch(err => {
                console.warn('Histórico indisponível para a evolução do treino.', err);
                return null;
            })
            : null;
    }, [userId]);

    return useCallback(() => {
        let timer;
        const timeout = new Promise(resolve => { timer = setTimeout(() => resolve(null), FINISH_WAIT_MS); });
        return Promise.race([Promise.resolve(loadRef.current), timeout]).finally(() => clearTimeout(timer));
    }, []);
}
