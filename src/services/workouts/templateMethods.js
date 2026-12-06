import { getFirestoreDeps } from '../../firebaseDb';
import { sortWorkoutTemplates } from '../../utils/workoutTemplateOrder';
import { notify } from '../../utils/notifyStore';
import { TEMPLATES_COLLECTION } from './constants';
import { clearTemplatesCache, getCachedTemplates, setCachedTemplates } from './templateCache';

/**
 * Leitura e escrita de fichas (`workout_templates`). Toda escrita na coleção
 * passa por aqui, via `workoutService`: criação manual, biblioteca de modelos
 * e importação por PDF usam o mesmo caminho.
 */
export const templateMethods = {
    /**
     * Busca templates de treino para um usuário específico.
     * @param {string} userId - O UID do usuário (ou estudante).
     * @param {boolean} forceRefresh - Ignorar cache.
     * @returns {Promise<Array>} Lista de templates.
     */
    async getTemplates(userId, forceRefresh = false) {
        const { db, collection, query, where, getDocs } = await getFirestoreDeps();
        // Retornar dados cacheados se válidos
        const now = Date.now();
        const cached = forceRefresh ? null : getCachedTemplates(userId, now);
        if (cached) return cached;

        try {
            const templatesRef = collection(db, TEMPLATES_COLLECTION);
            const q = query(
                templatesRef,
                where('userId', '==', userId)
            );

            const snap = await getDocs(q);
            const list = snap.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));

            const sorted = sortWorkoutTemplates(list);

            // Atualizar Cache
            setCachedTemplates(userId, sorted, now);

            return sorted;
        } catch (error) {
            console.error("Error fetching templates:", error);
            notify.error("Erro ao carregar treinos. Verifique sua conexão.");
            throw error;
        }
    },

    /**
     * Busca um único template de treino por ID.
     * @param {string} workoutId 
     * @returns {Promise<Object|null>}
     */
    async getWorkoutById(workoutId) {
        try {
            const { db, doc, getDoc } = await getFirestoreDeps();
            const docRef = doc(db, TEMPLATES_COLLECTION, workoutId);
            const snap = await getDoc(docRef);
            if (!snap.exists()) return null;
            return { id: snap.id, ...snap.data() };
        } catch (error) {
            console.error("Error fetching workout by ID:", error);
            return null;
        }
    },

    /**
     * Inscrever-se em atualizações em tempo real para templates de treino.
     * @param {string} userId
     * @param {function} onUpdate - Callback com nova lista de templates
     * @returns {function} Função unsubscribe
     */
    async subscribeToTemplates(userId, onUpdate) {
        const { db, collection, query, where, onSnapshot } = await getFirestoreDeps();
        const templatesRef = collection(db, TEMPLATES_COLLECTION);
        const q = query(templatesRef, where('userId', '==', userId));

        // onSnapshot retorna uma função de cancelamento
        return onSnapshot(q, (snapshot) => {
            const list = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));

            const sorted = sortWorkoutTemplates(list);

            // Também atualizar cache silenciosamente para mantê-lo fresco
            setCachedTemplates(userId, sorted, Date.now());

            onUpdate(sorted);
        }, (error) => {
            console.error("Error in template subscription:", error);
        });
    },

    /**
     * Limpar Cache de Templates (ex: após criar novo treino)
     */
    clearCache() {
        clearTemplatesCache();
    },

    async saveTemplateOrder(templates) {
        const orderedTemplates = templates.filter(template => template?.id);
        if (orderedTemplates.length === 0) return;

        const { db, doc, writeBatch } = await getFirestoreDeps();
        const batch = writeBatch(db);

        orderedTemplates.forEach((template, displayOrder) => {
            batch.update(doc(db, TEMPLATES_COLLECTION, template.id), { displayOrder });
        });

        await batch.commit();
        clearTemplatesCache();
    },

    /**
     * Cria uma ficha de treino (template) no Firestore.
     * Caminho de escrita único, reutilizado por CreateWorkoutPage, pela biblioteca
     * de modelos prontos e pela importação por PDF.
     *
     * @param {Object} params
     * @param {string} params.name - Nome da ficha.
     * @param {Array} params.exercises - Exercícios já sanitizados (sem Proxies/undefined).
     * @param {string} params.targetUserId - Dono da ficha (aluno ou o próprio usuário).
     * @param {string} params.createdBy - UID de quem está criando (sempre o autenticado).
     * @param {Object} [extra] - Campos opcionais permitidos (category, muscleGroups, displayOrder...).
     * @returns {Promise<string>} ID do documento criado.
     */
    async createTemplate({ name, exercises, targetUserId, createdBy }, extra = {}) {
        const { db, collection, addDoc, serverTimestamp } = await getFirestoreDeps();
        const docRef = await addDoc(collection(db, TEMPLATES_COLLECTION), {
            ...extra,
            name,
            exercises,
            createdBy,
            userId: targetUserId,
            assignedByTrainer: targetUserId !== createdBy,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        });
        clearTemplatesCache();
        return docRef.id;
    },

    /**
     * Atualiza nome e exercícios de uma ficha existente.
     * @param {string} templateId
     * @param {{ name: string, exercises: Array }} data
     */
    async updateTemplate(templateId, { name, exercises }) {
        const { db, doc, updateDoc, serverTimestamp } = await getFirestoreDeps();
        await updateDoc(doc(db, TEMPLATES_COLLECTION, templateId), {
            name,
            exercises,
            updatedAt: serverTimestamp()
        });
        clearTemplatesCache();
    },

    /**
     * Arquiva ou desarquiva uma ficha.
     * @param {string} templateId
     * @param {boolean} isArchived
     */
    async setTemplateArchived(templateId, isArchived) {
        const { db, doc, updateDoc } = await getFirestoreDeps();
        await updateDoc(doc(db, TEMPLATES_COLLECTION, templateId), { isArchived });
        clearTemplatesCache();
    },

    /**
     * Remove uma ficha. Não altera sessões já concluídas.
     * @param {string} templateId
     */
    async deleteTemplate(templateId) {
        const { db, doc, deleteDoc } = await getFirestoreDeps();
        await deleteDoc(doc(db, TEMPLATES_COLLECTION, templateId));
        clearTemplatesCache();
    },

    /**
     * Marca a ficha como executada agora.
     *
     * Mora aqui, e não no hook que finaliza a sessão, porque toda escrita em
     * `workout_templates` passa por este serviço — é o caminho único que a
     * criação manual, a biblioteca de modelos e a importação por PDF usam.
     *
     * Falha de propósito em silêncio: o treino já foi salvo quando isto roda, e
     * perder o carimbo de "último treino" não justifica mostrar erro a quem
     * acabou de terminar.
     *
     * @param {string} templateId
     * @returns {Promise<void>}
     */
    async markTemplatePerformed(templateId) {
        if (!templateId) return;
        try {
            const { db, doc, setDoc, serverTimestamp } = await getFirestoreDeps();
            await setDoc(
                doc(db, TEMPLATES_COLLECTION, templateId),
                { lastPerformed: serverTimestamp() },
                { merge: true }
            );
        } catch (err) {
            console.error('Error marking template as performed:', err);
        }
    },
};
