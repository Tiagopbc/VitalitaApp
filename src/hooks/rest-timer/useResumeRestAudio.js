import { useEffect } from 'react';
import { primeRestAudio } from '../../utils/restTimerAlerts';

export function useResumeRestAudio(isOpen) {
    /*
     * O iOS suspende o AudioContext ao mandar o app para segundo plano e não
     * o retoma sozinho. Sem isto, sair do app e voltar deixava o bipe de fim
     * de descanso mudo para sempre — `playRestCompleteSound` desiste quando o
     * contexto não está 'running', e `primeRestAudio` só era chamado ao abrir
     * o timer e no play/pause. É idempotente, então repetir não custa.
     */
    useEffect(() => {
        if (!isOpen) return undefined;
        const onVisibilityChange = () => {
            if (document.visibilityState === 'visible') primeRestAudio();
        };
        document.addEventListener('visibilitychange', onVisibilityChange);
        return () => document.removeEventListener('visibilitychange', onVisibilityChange);
    }, [isOpen]);
}
