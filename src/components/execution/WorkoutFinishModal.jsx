import React, { useMemo, useState } from 'react';
import { Share2 } from 'lucide-react';
import { Button } from '../design-system/Button';
import { getDailyQuote } from '../../data/motivationalQuotes';
import { SessionEvolution } from './SessionEvolution';
import { loadShareableMindsetWorkoutCard, loadShareableWorkoutCard } from './shareableWorkoutCardLoader';

const ShareableWorkoutCard = React.lazy(loadShareableWorkoutCard);
const ShareableMindsetWorkoutCard = React.lazy(loadShareableMindsetWorkoutCard);

const MODELOS = [
    { id: 'mindset', label: 'Com o pensamento' },
    { id: 'treino', label: 'Só o treino' },
];

/**
 * Modal final de treino: mostra a evolução do dia, renderiza o card compartilhável (canvas) e as ações
 * de compartilhar / fechar. `cardRef` é encaminhado ao canvas visível para
 * exportação. Há dois modelos: o card com o pensamento do dia (padrão desde
 * 07/12/2026) e o card só do treino, com a foto dos halteres.
 */
export function WorkoutFinishModal({ session, evolution = [], userName, sharing, onShare, onClose, cardRef }) {
    const [modelo, setModelo] = useState('mindset');
    const quote = useMemo(() => getDailyQuote(), []);
    // Com a evolução no topo, o card encolhe no celular para o botão de
    // compartilhar continuar perto. O canvas exportado não muda de tamanho.
    const cardScale = evolution.length > 0
        ? 'scale-[0.7] -mb-[198px]'
        : 'scale-[0.85] -mb-[92px]';

    return (
        <div className="fixed inset-0 z-[200] bg-black/95 backdrop-blur-xl animate-in fade-in overflow-y-auto">
            <div className="min-h-full flex flex-col items-center justify-center p-4">
                <div className="w-full max-w-md flex flex-col items-center space-y-4 my-auto">
                    <SessionEvolution evolution={evolution} />

                    {/* O fundo do modal é preto nos dois temas: os controles soltos
                        sobre ele ficam travados na paleta escura. */}
                    <div role="radiogroup" aria-label="Modelo do card" className="theme-dark-locked flex gap-2">
                        {MODELOS.map(({ id, label }) => (
                            <button
                                key={id}
                                type="button"
                                role="radio"
                                aria-checked={modelo === id}
                                onClick={() => setModelo(id)}
                                className={`px-4 py-2 rounded-full text-sm font-semibold border transition-colors ${modelo === id
                                    ? 'bg-cyan-400/15 border-cyan-400/60 text-cyan-300'
                                    : 'border-slate-700 text-slate-400 hover:text-white'}`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    <div className={`origin-top ${cardScale} sm:scale-100 sm:mb-0`}>
                        <React.Suspense fallback={
                            <div className="h-96 w-full rounded-3xl bg-slate-900/40 border border-slate-800/60 animate-pulse" />
                        }>
                            {modelo === 'mindset' ? (
                                <ShareableMindsetWorkoutCard
                                    ref={cardRef}
                                    session={session}
                                    quote={quote}
                                    userName={userName}
                                    isVisible={true}
                                />
                            ) : (
                                <ShareableWorkoutCard
                                    ref={cardRef}
                                    session={session}
                                    userName={userName}
                                    isVisible={true}
                                />
                            )}
                        </React.Suspense>
                    </div>

                    <div className="theme-dark-locked w-full space-y-3">
                        <Button
                            onClick={onShare}
                            disabled={sharing}
                            className="w-full h-12 vit-cta text-[#071226] font-semibold rounded-2xl flex items-center justify-center gap-2"
                        >
                            {sharing ? 'Gerando...' : (
                                <>
                                    <Share2 size={18} />
                                    Compartilhar Resultado
                                </>
                            )}
                        </Button>

                        <Button
                            onClick={onClose}
                            variant="ghost"
                            className="w-full h-12 text-slate-400 hover:text-white"
                        >
                            Fechar e Sair
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}
