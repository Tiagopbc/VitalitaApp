// src/firebaseAuth.js
/**
 * Inicialização isolada do Firebase Auth.
 */
import { connectAuthEmulator, getAuth, GoogleAuthProvider } from "firebase/auth";
import { app } from "./firebaseApp";

export const auth = getAuth(app);

// Só no build dos testes de ponta a ponta (.env.e2e). Sem a variável, o bundler
// remove este bloco do build de produção.
if (import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true') {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
}

export const googleProvider = new GoogleAuthProvider();
