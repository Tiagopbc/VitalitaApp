/**
 * finishedSessionService.js
 * Grava o treino finalizado sem depender de rede e sem perder nem duplicar.
 *
 * O backup local só some quando o servidor confirma. Até lá ele carrega o id da
 * sessão gravada (`finishedSessionId`): ao reabrir a ficha, `readPendingBackup`
 * usa esse id para saber se o treino já está salvo ou se precisa ser recuperado.
 */
import { getFirestoreDeps } from '../../firebaseDb';
import { notify } from '../../utils/notifyStore';
import { settleWrite } from '../../utils/settleWrite';
import { captureTechnicalError } from '../observabilityService';
import { readSessionBackup, removeSessionBackup, writeSessionBackup } from './sessionRecoveryService';

const SESSIONS_COLLECTION = 'workout_sessions';

// Se outro treino da mesma ficha já começou, o backup é dele: não mexer.
function removeBackupOf(backupKey, sessionId) {
    if (readSessionBackup(backupKey)?.finishedSessionId === sessionId) {
        removeSessionBackup(backupKey);
    }
}

/**
 * @returns {Promise<{ sessionId: string, status: 'confirmed'|'queued' }>}
 */
export async function saveFinishedSession({ backupKey, exercises, elapsedSeconds, buildPayload }) {
    const { db, collection, doc, setDoc, serverTimestamp } = await getFirestoreDeps();
    const sessionRef = doc(collection(db, SESSIONS_COLLECTION));
    const sessionId = sessionRef.id;

    writeSessionBackup(backupKey, { exercises, elapsedSeconds, finishedSessionId: sessionId });

    const write = setDoc(sessionRef, buildPayload(serverTimestamp));
    const status = await settleWrite(write);

    if (status === 'confirmed') {
        removeBackupOf(backupKey, sessionId);
    } else {
        write.then(
            () => removeBackupOf(backupKey, sessionId),
            err => {
                console.error('Treino da fila recusado pelo servidor', err);
                captureTechnicalError(err, { operation: 'session_sync_failed', source: 'finished_workout' });
                notify.error('O treino finalizado não foi salvo. Abra a ficha de novo para recuperá-lo.');
            }
        );
    }

    return { sessionId, status };
}

async function sessionExists({ db, doc, getDoc, getDocFromCache }, sessionId) {
    const sessionRef = doc(db, SESSIONS_COLLECTION, sessionId);
    // Cache primeiro: a escrita ainda na fila só existe lá, e o servidor
    // responderia `permission-denied` (as rules leem o dono do documento).
    for (const read of [getDocFromCache, getDoc]) {
        try {
            if ((await read(sessionRef)).exists()) return true;
        } catch {
            // Fora do cache, sem rede ou inexistente: tenta a próxima leitura.
        }
    }
    return false;
}

/**
 * Backup local que ainda representa um treino em andamento, ou null.
 */
export async function readPendingBackup(deps, backupKey) {
    const backup = readSessionBackup(backupKey);
    if (!backup?.finishedSessionId) return backup;

    if (await sessionExists(deps, backup.finishedSessionId)) {
        removeBackupOf(backupKey, backup.finishedSessionId);
        return null;
    }
    return backup;
}
