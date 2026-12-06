import { useEffect, useState } from 'react';

/** Se o usuário logado é personal. Volta a falso no logout ou troca de usuário. */
export function useTrainerStatus(userId) {
    const [isTrainer, setIsTrainer] = useState(false);

    useEffect(() => {
        // Sem usuário não há o que buscar. O status volta a falso no cleanup da
        // execução anterior (logout ou troca de usuário), e não no corpo do
        // efeito: setState síncrono em efeito dispara render em cascata.
        if (!userId) return undefined;

        async function checkTrainerStatus() {
            try {
                const { userService } = await import('../../services/userService');
                const result = await userService.checkTrainerStatus(userId);
                setIsTrainer(result);
            } catch (err) {
                console.error("Error checking trainer status:", err);
            }
        }

        checkTrainerStatus();
        return () => setIsTrainer(false);
    }, [userId]);

    return { isTrainer, resetTrainerStatus: () => setIsTrainer(false) };
}
