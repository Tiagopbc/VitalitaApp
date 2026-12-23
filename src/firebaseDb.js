// src/firebaseDb.js
/**
 * Inicialização isolada do Firestore + persistência offline.
 * Carregado sob demanda para reduzir JS inicial.
 */
import { app } from "./firebaseApp";

let firestorePromise;
let dbPromise;

function loadFirestore() {
    if (!firestorePromise) {
        firestorePromise = import('firebase/firestore');
    }
    return firestorePromise;
}

function createDb(firestore) {
    const {
        getFirestore,
        initializeFirestore,
        persistentLocalCache,
        persistentMultipleTabManager
    } = firestore;

    if (typeof initializeFirestore !== 'function' || typeof persistentLocalCache !== 'function') {
        return getFirestore(app);
    }

    try {
        const localCache =
            typeof persistentMultipleTabManager === 'function'
                ? persistentLocalCache({ tabManager: persistentMultipleTabManager() })
                : persistentLocalCache();

        return initializeFirestore(app, { localCache });
    } catch (err) {
        if (err?.code === 'unimplemented') {
            console.warn('Persistência não suportada pelo navegador, usando cache em memória.');
        } else if (err?.code === 'failed-precondition') {
            console.warn('Falha na persistência local do Firestore; usando cache em memória.');
        } else {
            console.warn('Falha ao configurar cache persistente do Firestore; usando cache em memória.', err);
        }
        return getFirestore(app);
    }
}

export async function getDb() {
    if (!dbPromise) {
        dbPromise = (async () => {
            const firestore = await loadFirestore();
            const db = createDb(firestore);
            // Só no build dos testes de ponta a ponta (.env.e2e); some do build
            // de produção.
            if (import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true') {
                firestore.connectFirestoreEmulator(db, '127.0.0.1', 8080);
            }
            return db;
        })();
    }
    return dbPromise;
}

export async function getFirestoreDeps() {
    const [db, firestore] = await Promise.all([getDb(), loadFirestore()]);
    return { db, ...firestore };
}
