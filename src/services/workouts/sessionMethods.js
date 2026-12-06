import { getFirestoreDeps } from '../../firebaseDb';
import { notify } from '../../utils/notifyStore';
import { toMillis } from '../../utils/firestoreDate';
import { SESSIONS_COLLECTION, SESSION_LIMITS } from './constants';

function mapSessionDoc(doc) {
    return { id: doc.id, ...doc.data() };
}

function getSessionTimestampMs(session) {
    const raw = session?.completedAt || session?.completedAtClient || session?.date || session?.createdAt || session?.timestamp;
    return toMillis(raw);
}

function sortSessionsByMostRecent(sessions) {
    return [...sessions].sort((a, b) => getSessionTimestampMs(b) - getSessionTimestampMs(a));
}

async function getLegacyRecentSessions(deps, userId, safeLimit) {
    const { db, collection, query, where, limit, getDocs } = deps;
    const sessionsRef = collection(db, SESSIONS_COLLECTION);
    const fallbackQuery = query(
        sessionsRef,
        where('userId', '==', userId),
        limit(safeLimit)
    );
    const snap = await getDocs(fallbackQuery);
    return sortSessionsByMostRecent(snap.docs.map(mapSessionDoc));
}

/**
 * Leitura do histórico de sessões (`workout_sessions`) e gravação do cardio manual.
 */
export const sessionMethods = {
    /**
     * Busca sessões de histórico de treino com paginação.
     * @param {string} userId - O UID do usuário.
     * @param {string} templateName - Filtro por nome de template ou ID (Legado usa templateName).
     * @param {string} exerciseName - Filtro opcional por exercício (geralmente client-side, mas podemos tentar server-side se estrutura permitir).
     * @param {Object} lastDoc - O último snapshot de documento da busca anterior (para paginação).
     * @param {number} pageSize - Número de itens para buscar.
     * @returns {Promise<{data: Array, lastDoc: Object, hasMore: boolean}>}
     */
    async getHistory(userId, templateName, lastDoc = null, pageSize = 10) {
        try {
            const { db, collection, query, where, orderBy, startAfter, limit, getDocs } = await getFirestoreDeps();
            const sessionsRef = collection(db, SESSIONS_COLLECTION);

            // Restrições base
            const constraints = [
                where('userId', '==', userId),
            ];

            if (templateName) {
                constraints.push(where('templateName', '==', templateName));
            }

            // Nota: Se filtrar por templateName, idealmente precisamos de um índice composto com completedAt.
            // Se apenas userId, precisamos de índice em userId + completedAt.

            // Nota: Se usarmos 'where' na igualdade (userId, templateName) e sort por completedAt,
            // Firestore requer um Índice Composto.
            // "userId Asc, templateName Asc, completedAt Desc"

            // Se quisermos evitar criação de índice AGORA MESMO para a demo do usuário, talvez tenhamos que buscar mais e fatiar?
            // Mas o objetivo É otimização. Então DEVEMOS solicitar o índice.
            // Contudo, para manter "funcionalidade existente" sem quebrar fluxo atual (que removeu orderBy), 
            // talvez não possamos paginar totalmente server-side sem esse índice.

            // Estratégia: Ordenação Server-side para garantir paginação consistente.
            // Isso requer um Índice Composto (userId + completedAt) no Firestore.
            // Se o índice faltar, a query lançará erro (monitorado no console/toast).
            // Otimização: Ordenação Server-side (Requer índice composto [userId, completedAt] no Firebase Console)
            constraints.push(orderBy('completedAt', 'desc'));

            if (lastDoc) {
                constraints.push(startAfter(lastDoc));
            }

            constraints.push(limit(pageSize));

            const q = query(sessionsRef, ...constraints);
            const snap = await getDocs(q);

            const data = snap.docs.map(mapSessionDoc);
            const newLastDoc = snap.docs[snap.docs.length - 1];

            return {
                data,
                // Na ordenação server-side, a ordem já vem correta
                lastDoc: newLastDoc,
                hasMore: snap.docs.length === pageSize
            };

        } catch (error) {
            console.error("Error fetching history:", error);
            if (error.code === 'failed-precondition') {
                console.warn("🔥 FIRESTORE INDEX MISSING! Open this link to create it:", error.message);
                notify.error("Erro de índice. Verifique o console.");
            } else {
                notify.error("Erro ao carregar histórico.");
            }
            throw error;
        }
    },

    /**
     * Busca as sessões concluídas mais recentes com limite explícito.
     * Use este método para dashboards, estatísticas recentes e telas que não precisam
     * materializar todo o histórico do usuário.
     * @param {string} userId
     * @param {number} limitCount
     * @returns {Promise<Array>}
     */
    async getRecentSessions(userId, limitCount = SESSION_LIMITS.dashboardRecent) {
        const deps = await getFirestoreDeps();
        const { db, collection, query, where, orderBy, limit, getDocs } = deps;
        const safeLimit = Math.max(1, Math.min(Number(limitCount) || SESSION_LIMITS.dashboardRecent, 500));
        const sessionsRef = collection(db, SESSIONS_COLLECTION);
        const q = query(
            sessionsRef,
            where('userId', '==', userId),
            orderBy('completedAt', 'desc'),
            limit(safeLimit)
        );

        try {
            const snap = await getDocs(q);
            const sessions = snap.docs.map(mapSessionDoc);
            if (sessions.length > 0) return sessions;
        } catch (error) {
            console.warn('Falling back to legacy recent sessions query.', error);
        }

        return getLegacyRecentSessions(deps, userId, safeLimit);
    },

    /**
     * Inscrever-se nas sessões recentes do usuário.
     * Mantém o dashboard em tempo real sem abrir stream sobre todo o histórico.
     * @param {string} userId
     * @param {function} callback
     * @param {number} limitCount
     * @returns {function} unsubscribe
     */
    async subscribeToRecentSessions(userId, callback, limitCount = SESSION_LIMITS.dashboardRecent) {
        const { db, collection, query, where, orderBy, limit, onSnapshot } = await getFirestoreDeps();
        const safeLimit = Math.max(1, Math.min(Number(limitCount) || SESSION_LIMITS.dashboardRecent, 500));
        const sessionsRef = collection(db, SESSIONS_COLLECTION);
        const q = query(
            sessionsRef,
            where('userId', '==', userId),
            orderBy('completedAt', 'desc'),
            limit(safeLimit)
        );
        return onSnapshot(q, (snapshot) => {
            const sessions = snapshot.docs.map(mapSessionDoc);
            callback(sessions);
        }, (error) => {
            console.error("Error subscribing to recent sessions:", error);
        });
    },

    /**
     * Salva uma sessão manual de Cardio no histórico do usuário.
     * @param {string} userId
     * @param {Object} cardioData
     * @returns {Promise<string>} O ID do documento criado
     */
    async saveCardioSession(userId, cardioData) {
        try {
            const { db, collection, addDoc, serverTimestamp } = await getFirestoreDeps();
            const sessionsRef = collection(db, SESSIONS_COLLECTION);
            
            const sessionDoc = {
                userId,
                isCardio: true,
                workoutName: `Cardio: ${cardioData.activityType}`,
                activityType: cardioData.activityType,
                durationMin: Number(cardioData.durationMin) || 0,
                distanceKm: Number(cardioData.distanceKm) || 0,
                intensity: cardioData.intensity,
                calories: Number(cardioData.calories) || 0,
                notes: cardioData.notes || '',
                createdAt: serverTimestamp(),
                completedAt: serverTimestamp(),
                completedAtClient: new Date().toISOString(),
                // Arrays vazios para garantir retrocompatibilidade com componentes que esperam treinos de força
                exercises: [],
                results: {} 
            };

            const docRef = await addDoc(sessionsRef, sessionDoc);
            return docRef.id;
        } catch (error) {
            console.error("Error saving cardio session:", error);
            notify.error("Erro ao salvar sessão de cardio.");
            throw error;
        }
    },
};
