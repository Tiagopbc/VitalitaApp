// Leitura direta do emulador do Firestore, para conferir o que ficou gravado
// sem depender dos textos da tela. O token `owner` só existe no emulador e
// ignora as regras.
const DOCUMENTOS = 'http://127.0.0.1:8080/v1/projects/demo-vitalita/databases/(default)/documents';

function valor(campo) {
    if (campo.arrayValue) return (campo.arrayValue.values ?? []).map(valor);
    if (campo.mapValue) return campos(campo.mapValue.fields);
    if (campo.integerValue !== undefined) return Number(campo.integerValue);
    return Object.values(campo)[0];
}

function campos(fields = {}) {
    return Object.fromEntries(Object.entries(fields).map(([nome, campo]) => [nome, valor(campo)]));
}

async function consultar(colecao, campo, igualA) {
    const resposta = await fetch(`${DOCUMENTOS}:runQuery`, {
        method: 'POST',
        headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
        body: JSON.stringify({
            structuredQuery: {
                from: [{ collectionId: colecao }],
                where: {
                    fieldFilter: { field: { fieldPath: campo }, op: 'EQUAL', value: { stringValue: igualA } }
                }
            }
        })
    });
    if (!resposta.ok) throw new Error(`Emulador do Firestore respondeu ${resposta.status}`);
    const linhas = await resposta.json();
    return linhas
        .filter((linha) => linha.document)
        .map(({ document }) => ({ id: document.name.split('/').pop(), ...campos(document.fields) }));
}

export async function usuarioPorEmail(email) {
    const [usuario] = await consultar('users', 'email', email);
    return usuario;
}

export const sessoesDe = (userId) => consultar('workout_sessions', 'userId', userId);

export const treinosAtivosDe = (userId) => consultar('active_workouts', 'userId', userId);
