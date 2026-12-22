import React from 'react';
import { Button } from '../design-system/Button';
import { BrandMark } from '../design-system/BrandMark';

/** Boas-vindas depois do cadastro, com contagem para fechar sozinho. */
export function WelcomeModal({ firstName, seconds, canceled, onGo, onCancel, onOverlayClick }) {
    return (
        <div
            className="fixed inset-0 z-[220] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-in fade-in duration-200"
            role="presentation"
            onMouseDown={onOverlayClick}
        >
            <div
                className="w-full max-w-sm rounded-3xl vit-raised p-6 flex flex-col items-center text-center animate-in zoom-in-95 duration-200"
                role="dialog"
                aria-modal="true"
                aria-labelledby="welcome-title"
            >
                <BrandMark size={64} ring className="text-slate-100 mb-4" />
                <h2 id="welcome-title" className="font-heading text-xl font-semibold text-white">
                    {firstName ? `Boas-vindas, ${firstName}` : 'Boas-vindas'}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    Sua conta foi criada. Agora é só montar a primeira ficha e começar a treinar.
                </p>
                <Button onClick={onGo} size="lg" fullWidth className="mt-6">
                    Ir para o app
                </Button>
                {!canceled && (
                    <p className="mt-3 text-xs text-slate-400 tabular-nums">
                        Fecha sozinho em {seconds}s.{' '}
                        <button
                            type="button"
                            onClick={onCancel}
                            className="inline-flex min-h-11 items-center px-1 font-semibold text-slate-200 underline underline-offset-4 hover:text-white"
                        >
                            Manter aberto
                        </button>
                    </p>
                )}
            </div>
        </div>
    );
}
