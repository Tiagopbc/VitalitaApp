import { getFirestoreDeps } from '../../firebaseDb';
import { catalogValuesFor } from '../../data/muscleGroups';
import { notify } from '../../utils/notifyStore';

// Catálogo global por grupo muscular. Sem expiração de propósito:
// `exercises_catalog` é somente-leitura pelas regras, então o conteúdo não muda
// durante a sessão. Evita reler 100 documentos a cada troca do filtro — e agora
// que os 10 grupos retornam resultado, a troca acontece muito mais.
// Não é limpo por `clearCache()`: não tem relação com o usuário logado.
const catalogByMuscleCache = new Map();
const CATALOG_GROUP_FETCH_LIMIT = 100;

/**
 * Busca no catálogo global de exercícios (`exercises_catalog`).
 */
export const exerciseCatalogMethods = {
    /**
     * Buscar exercícios no catálogo global.
     * @param {string} searchTerm
     * @param {string|null} muscleFilter (Opcional)
     * @param {number} limitCount
     * @returns {Promise<Array>}
     */
    async searchExercises(searchTerm, muscleFilter = null, limitCount = 20) {
        try {
            const { db, collection, query, where, limit, getDocs } = await getFirestoreDeps();
            const catalogRef = collection(db, 'exercises_catalog');
            const term = searchTerm ? searchTerm.toLowerCase().trim() : '';

            // ESTRATÉGIA:
            // 1. Se Filtro Muscular ON: Query por Grupo Muscular -> Filtro por Nome client-side.
            //    Razão: Evita necessidade de Índice Composto (Músculo + ChaveBusca) que quebra se ausente.
            // 2. Se Filtro Muscular OFF: Query por ChaveBusca (Range) -> Busca prefixo padrão.

            let results;

            if (muscleFilter) {
                // O catálogo grava o vocabulário do dataset de origem ("Isquiotibiais",
                // "Meio-das-costas", "Biceps"), não o rótulo desta tela. Comparar por
                // igualdade só acertava "Peito" e "Ombros"; daí o `in` com os aliases.
                // Ver src/data/muscleGroups.js.
                results = catalogByMuscleCache.get(muscleFilter);
                if (!results) {
                    const q = query(
                        catalogRef,
                        where('muscleGroup', 'in', catalogValuesFor(muscleFilter)),
                        limit(CATALOG_GROUP_FETCH_LIMIT)
                    );
                    const snap = await getDocs(q);
                    results = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                    catalogByMuscleCache.set(muscleFilter, results);
                }
            } else {
                const constraints = term
                    // Busca Global (Prefixo)
                    ? [
                        where('searchKey', '>=', term),
                        where('searchKey', '<=', term + '\uf8ff'),
                        limit(limitCount)
                    ]
                    // Sem filtro e sem termo: devolve só alguns, para não varrer o catálogo.
                    : [limit(limitCount)];

                const snap = await getDocs(query(catalogRef, ...constraints));
                results = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            }

            // Filtragem no cliente se usamos estratégia de filtro muscular com um termo
            if (muscleFilter && term) {
                results = results.filter(r => {
                    const name = r.name?.toLowerCase() || '';
                    const searchKey = r.searchKey || '';
                    return name.includes(term) || searchKey.includes(term);
                });
                // Re-aplicar limite após filtragem
                results = results.slice(0, limitCount);
            }

            return results;

        } catch (error) {
            console.error("Error searching exercises:", error);
            notify.error("Erro ao buscar exercícios. Verifique sua conexão.");
            return [];
        }
    },
};
