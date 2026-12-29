import { Button } from '../design-system/Button';
import { summarizeMissingSets } from '../../utils/missingSets';

/**
 * Modal de confirmação para finalizar o treino, com as séries que ainda
 * faltam por exercício. Mantido como componente
 * local (o ConfirmDialog do design system não reproduz 1:1 este layout,
 * variante de sucesso e animação) — a troca fica para PR separado.
 */
export function ConfirmFinishModal({ exercises, onClose, onConfirm }) {
    const { total, missing, exercises: incomplete } = summarizeMissingSets(exercises);

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="w-full max-w-xs bg-[#0c1a33] border border-slate-700 rounded-2xl p-6 shadow-2xl animate-in zoom-in-95 duration-200">
                <h3 className="text-lg font-bold text-white mb-2">Finalizar Treino?</h3>
                {missing === 0 ? (
                    <p className="text-slate-400 text-sm mb-6">
                        {total > 0 ? 'Todas as séries foram concluídas.' : 'Deseja encerrar o treino agora?'}
                    </p>
                ) : (
                    <div className="mb-6 text-sm">
                        <p className="text-slate-400 mb-3">
                            {missing === 1 ? 'Falta' : 'Faltam'} {missing} de {total} {total === 1 ? 'série' : 'séries'}:
                        </p>
                        {/* Ficha longa rola aqui dentro. A altura corta um item ao meio de propósito, para mostrar que há mais. */}
                        <ul aria-label="Séries que faltam" tabIndex={0} className="max-h-[min(16.5rem,45dvh)] space-y-2 overflow-y-auto overscroll-contain">
                            {incomplete.map(({ key, name, label }) => (
                                <li key={key}>
                                    <span className="block break-words font-semibold text-slate-200">{name}</span>
                                    <span className="block text-slate-400">{label}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
                <div className="flex gap-3">
                    <Button
                        onClick={onClose}
                        variant="ghost"
                        className="flex-1 h-10 text-slate-300 hover:text-white hover:bg-slate-800"
                    >
                        Voltar
                    </Button>
                    <Button
                        onClick={onConfirm}
                        variant="success"
                        className="flex-1 h-10"
                    >
                        Confirmar
                    </Button>
                </div>
            </div>
        </div>
    );
}
