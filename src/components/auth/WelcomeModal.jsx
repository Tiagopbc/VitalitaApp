import React from 'react';

/** Boas-vindas depois do cadastro, com contagem para fechar sozinho. */
export function WelcomeModal({ firstName, seconds, canceled, onGo, onCancel, onOverlayClick }) {
    return (
        <div className="welcome-overlay" role="presentation" onMouseDown={onOverlayClick}>
            <div className="welcome-modal" role="dialog">
                <h3 className="welcome-title">Conta criada com sucesso</h3>
                <p className="welcome-text">Bem-vindo ao VITALITÀ, {firstName || 'bem-vindo'}.</p>
                <button className="header-history-button" style={{ width: '100%' }} onClick={onGo}>Ir para o app</button>
                <div className="welcome-footer">
                    {!canceled && <span className="welcome-count">Redirecionando em {seconds}s.</span>}
                    {!canceled && <button className="welcome-cancel" onClick={onCancel}>Cancelar</button>}
                </div>
            </div>
        </div>
    );
}
