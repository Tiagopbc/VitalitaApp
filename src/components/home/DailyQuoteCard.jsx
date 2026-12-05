/**
 * DailyQuoteCard.jsx
 * "Pensamento do dia" no fim da home: frase em destaque, autor e o
 * Compartilhar em texto. O canvas oculto (ShareableQuoteCard) vira a imagem
 * compartilhada; o estado vem de useShareQuote.
 */
import React from 'react';
import { ShareableQuoteCard } from '../sharing/ShareableQuoteCard';

// As frases guardam o autor depois de " — " (motivationalQuotes.js).
function splitQuote(quote) {
    const index = quote.lastIndexOf(' — ');
    if (index === -1) return { text: quote, author: '' };
    return { text: quote.slice(0, index), author: quote.slice(index + 3) };
}

export function DailyQuoteCard({ quote, userName, sharing, onShare, shareRef }) {
    const { text, author } = splitQuote(quote);

    return (
        <>
            <section className="mt-6 px-1" aria-label="Pensamento do dia">
                <p className="mb-2 text-xs font-semibold text-slate-400">Pensamento do dia</p>
                <p className="font-heading text-[17px] font-semibold leading-snug text-white">
                    “{text}”
                </p>
                <div className="mt-1 flex items-center justify-between">
                    <span className="text-[13px] text-slate-400">{author}</span>
                    <button
                        type="button"
                        onClick={onShare}
                        disabled={sharing}
                        className="-mr-2 px-2 py-3 text-xs font-semibold text-cyan-400 disabled:opacity-50"
                    >
                        {sharing ? 'Gerando imagem…' : 'Compartilhar'}
                    </button>
                </div>
            </section>

            <ShareableQuoteCard
                ref={shareRef}
                quote={quote}
                userName={userName}
                isVisible={false}
            />
        </>
    );
}
