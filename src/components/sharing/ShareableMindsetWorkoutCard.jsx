import React, { forwardRef, useEffect } from 'react';
import { displayNameOf } from './canvasHelpers';
import { CARD_HEIGHT, CARD_WIDTH, drawMindsetWorkoutCard } from './mindsetWorkoutCardDraw';

/** Espera as fontes do card, com teto, para o canvas não sair com fonte do sistema. */
function fontesProntas() {
    if (typeof document === 'undefined' || !document.fonts?.load) return Promise.resolve();
    const fontes = ['600 66px Outfit', '700 69px Outfit', '500 39px Inter', '700 32px Inter']
        .map((f) => document.fonts.load(f).catch(() => undefined));
    const teto = new Promise((r) => setTimeout(r, 1500));
    return Promise.race([Promise.all(fontes), teto]);
}

/**
 * Card "pensamento + treino feito": a frase do dia em cima e o treino
 * concluído embaixo, em 1080×1920 (story). O desenho mora em
 * `mindsetWorkoutCardDraw.js`; aqui só o canvas e o momento de desenhar.
 */
export const ShareableMindsetWorkoutCard = forwardRef(({ session, quote, isVisible = false, userName = 'Atleta' }, ref) => {
    const displayName = displayNameOf(userName);

    useEffect(() => {
        if (!session) return undefined;
        const canvas = ref?.current;
        const ctx = canvas?.getContext('2d');
        if (!ctx) return undefined;

        let cancelado = false;
        const desenhar = () => drawMindsetWorkoutCard(ctx, { quote, session, userName: displayName });
        desenhar();
        // Redesenha quando as fontes chegarem (o primeiro desenho pode ter usado a de reserva).
        fontesProntas().then(() => { if (!cancelado) desenhar(); });
        return () => { cancelado = true; };
    }, [session, quote, displayName, ref]);

    if (!session) return null;

    const style = isVisible ? {
        position: 'relative',
        boxShadow: '0 18px 44px -22px rgba(0, 0, 0, 0.65)',
        width: '400px',
        height: '711px',
        borderRadius: '24px',
        border: '1px solid rgba(148, 163, 184, 0.15)',
        backgroundColor: '#071226',
    } : {
        position: 'fixed',
        left: '-9999px',
        top: 0,
        width: '400px',
        height: '711px'
    };

    return (
        <canvas
            ref={ref}
            width={CARD_WIDTH}
            height={CARD_HEIGHT}
            id="share-mindset-card-canvas"
            style={style}
        />
    );
});

ShareableMindsetWorkoutCard.displayName = 'ShareableMindsetWorkoutCard';
