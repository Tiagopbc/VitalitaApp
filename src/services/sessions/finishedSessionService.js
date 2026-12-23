/**
 * finishedSessionService.js
 * Grava o treino finalizado sem depender de rede e sem perder nem duplicar.
 *
 * Ao finalizar, o backup do treino muda de chave e ganha o id da sessão gravada;
 * só some quando o servidor confirma. A chave é outra porque um treino novo da
 * mesma ficha já grava por cima da normal. Ao reabrir a ficha, `readPendingBackup`
 * usa o id para saber se o treino está salvo ou precisa ser recuperado.
 */
import { getFirestoreDeps } from '../../firebaseDb';
import { notify } from '../../utils/notifyStore';
import { settleWrite } from '../../utils/settleWrite';
import { captureTechnicalError } from '../observabilityService';
import { readSessionBackup, removeSessionBackup, writeSessionBackup } from './sessionRecoveryService';

const SESSIONS_COLLECTION = 'workout_sessions';

function finishedKey(backupKey) {
    return backupKey && `${backupKey}_finalizado`;
}

// O id confere porque outro treino da ficha pode ter sido finalizado depois.
function removeFinishedBackup(backupKey, sessionId) {
    if (readSessionBackup(finishedKey(backupKey))?.finishedSessionId === sessionId) {
        removeSessionBackup(finishedKey(backupKey));
    }
}

// Sessão que não foi salva volta a ser um treino em andamento.
function restoreFinishedBackup(backupKey) {
    const { exercises, elapsedSeconds } = readSessionBackup(finishedKey(backupKey));
    writeSessionBackup(backupKey, { exercises, elapsedSeconds });
    removeSessionBackup(finishedKey(backupKey));
    return readSessionBackup(backupKey);
}

/**
 * @returns {Promise<{ sessionId: string, status: 'confirmed'|'queued' }>}
 */
export async function saveFinishedSession({ backupKey, exercises, elapsedSeconds, buildPayload }) {
    const { db, collection, doc, setDoc, serverTimestamp } = await getFirestoreDeps();
    const sessionRef = doc(collection(db, SESSIONS_COLLECTION));
    const sessionId = sessionRef.id;

    const write = setDoc(sessionRef, buildPayload(serverTimestamp));
    writeSessionBackup(finishedKey(backupKey), { exercises, elapsedSeconds, finishedSessionId: sessionId });

    // Recusa antes do teto rejeita aqui, com o backup normal ainda no lugar.
    let status;
    try {
        status = await settleWrite(write);
    } catch (err) {
        removeFinishedBackup(backupKey, sessionId);
        throw err;
    }
    removeSessionBackup(backupKey);

    if (status === 'confirmed') {
        removeFinishedBackup(backupKey, sessionId);
    } else {
        write.then(
            () => removeFinishedBackup(backupKey, sessionId),
            err => {
                console.error('Treino da fila recusado pelo servidor', err);
                captureTechnicalError(err, { operation: 'session_sync_failed', source: 'finished_workout' });
                notify.error('O treino finalizado não foi salvo. Abra a ficha de novo para recuperá-lo.');
            }
        );
    }

    return { sessionId, status };
}

async function findSession({ db, doc, getDoc, getDocFromCache }, sessionId) {
    const sessionRef = doc(db, SESSIONS_COLLECTION, sessionId);
    // Cache primeiro: a escrita ainda na fila só existe lá, e o servidor
    // responderia `permission-denied` (as rules leem o dono do documento).
    for (const read of [getDocFromCache, getDoc]) {
        try {
            const snap = await read(sessionRef);
            if (snap.exists()) return snap;
        } catch {
            // Fora do cache, sem rede ou inexistente: tenta a próxima leitura.
        }
    }
    return null;
}

/**
 * Backup local que ainda representa um treino em andamento, ou null.
 */
export async function readPendingBackup(deps, backupKey) {
    const finished = readSessionBackup(finishedKey(backupKey));
    const sessionId = finished?.finishedSessionId;
    const snap = sessionId ? await findSession(deps, sessionId) : null;

    // Na fila (`hasPendingWrites`) o servidor ainda pode recusar: o backup fica.
    if (snap && !snap.metadata.hasPendingWrites) removeFinishedBackup(backupKey, sessionId);

    // Fechar o app no meio da finalização deixa os dois backups do mesmo treino.
    const current = readSessionBackup(backupKey);
    if (snap && current && current.timestamp <= finished.timestamp) {
        removeSessionBackup(backupKey);
        return null;
    }
    if (current) return current;
    return sessionId && !snap ? restoreFinishedBackup(backupKey) : null;
}
