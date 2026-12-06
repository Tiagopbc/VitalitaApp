import { useCallback, useEffect, useMemo, useState } from 'react';
import { safeGetItem, safeRemoveItem } from '../../utils/storage';

function getFirstNameFromDisplayName(displayName) {
    const parts = (displayName || '').trim().split(/\s+/).filter(Boolean);
    return parts[0] || '';
}

/**
 * Modal de boas-vindas depois do cadastro: abre quando o cadastro deixou
 * `welcomePending` no storage e fecha sozinho após 10 segundos, a menos que
 * o usuário cancele a contagem.
 */
export function useWelcomeModal(user) {
    const [open, setOpen] = useState(false);
    const [canceled, setCanceled] = useState(false);
    const [seconds, setSeconds] = useState(10);

    const firstName = useMemo(() => {
        const stored = safeGetItem('welcomeFirstName') || '';
        if (stored.trim()) return stored.trim();
        return getFirstNameFromDisplayName(user?.displayName || '');
    }, [user?.displayName]);

    const clearFlags = useCallback(() => {
        safeRemoveItem('welcomePending');
        safeRemoveItem('welcomeFirstName');
    }, []);

    useEffect(() => {
        if (!user) return;
        const pending = safeGetItem('welcomePending') === '1';
        if (pending) {
            setTimeout(() => {
                setOpen(true);
                setSeconds(10);
            }, 0);
        }
    }, [user, open]);

    // Sem usuário o modal não aparece. Derivado no render em vez de fechar
    // por setState dentro do efeito; o logout fecha de vez com `dismiss`.
    const visible = open && Boolean(user);

    useEffect(() => {
        if (!visible || canceled) return;
        const id = window.setInterval(() => {
            setSeconds((prev) => {
                if (prev <= 1) {
                    setOpen(false);
                    clearFlags();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => window.clearInterval(id);
    }, [clearFlags, visible, canceled]);

    function dismiss() {
        setOpen(false);
        clearFlags();
    }

    return {
        open: visible,
        canceled,
        seconds,
        firstName,
        dismiss,
        cancelCountdown: () => setCanceled(true),
        handleOverlayClick: (e) => { if (e.target === e.currentTarget) dismiss(); },
    };
}
