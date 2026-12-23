/**
 * settleWrite.js
 *
 * No Firestore, a promessa de uma escrita só resolve quando o SERVIDOR
 * confirma. Sem rede ela fica pendente até a conexão voltar, embora a escrita
 * já esteja aplicada no cache e na fila de envio. Quem dá `await` direto trava
 * a tela — foi o que prendia o "Finalizando" na academia sem sinal.
 */

const ONLINE_LIMIT_MS = 4000;
// Curto, mas não zero: dá tempo de um erro imediato (dado inválido) aparecer.
const OFFLINE_LIMIT_MS = 300;

/**
 * Espera a confirmação do servidor até um teto.
 * @param {Promise<unknown>} write Promessa da escrita.
 * @returns {Promise<'confirmed'|'queued'>} `queued` quando a escrita ficou na
 *   fila. Rejeita se o erro chegar antes do teto; depois dele, tratar a
 *   rejeição de `write` é de quem chamou.
 */
export async function settleWrite(write) {
    const limitMs = navigator.onLine === false ? OFFLINE_LIMIT_MS : ONLINE_LIMIT_MS;
    let timerId;
    try {
        return await Promise.race([
            write.then(() => 'confirmed'),
            new Promise(resolve => {
                timerId = setTimeout(() => resolve('queued'), limitMs);
            })
        ]);
    } finally {
        clearTimeout(timerId);
    }
}
