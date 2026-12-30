import { randomUUID } from 'node:crypto';
import { expect, test as base } from '@playwright/test';
import { usuarioPorEmail } from './firestore.js';

const SENHA = 'Senha#123';

// Endereços que o app pode chamar durante o teste: ele mesmo e os emuladores.
const HOSTS_LOCAIS = new Set(['127.0.0.1', 'localhost']);

// Endereços do Google que o SDK do Firebase chama sozinho, e o app funciona sem
// eles. São bloqueados sem virar erro.
const BLOQUEIOS_ESPERADOS = new Set([
    // Biblioteca do Auth para o login em popup; o percurso usa e-mail e senha.
    'https://apis.google.com/js/api.js',
    // Sonda de internet do Firestore quando um canal com o servidor cai. Ele
    // abre outro canal em seguida; se não abrir, o próprio percurso falha.
    'https://www.google.com/images/cleardot.gif'
]);

/**
 * Prepara um contexto de navegador vigiado: nada sai da máquina, e erro de
 * JavaScript ou acesso negado pelas firestore.rules vira falha do teste, mesmo
 * quando a tela engole o erro.
 */
async function vigiar(context, problemas) {
    await context.route('**/*', (route) => {
        const url = new URL(route.request().url());
        if (!HOSTS_LOCAIS.has(url.hostname)) {
            const endereco = `${url.origin}${url.pathname}`;
            if (!BLOQUEIOS_ESPERADOS.has(endereco)) problemas.push(`requisição para fora: ${endereco}`);
            return route.abort();
        }
        // Script do Speed Insights: só existe na Vercel.
        if (url.pathname.startsWith('/_vercel/')) return route.abort();
        return route.continue();
    });
    context.on('weberror', (erro) => problemas.push(`erro na página: ${erro.error().stack}`));
    context.on('console', (mensagem) => {
        // O emulador troca a mensagem padrão pela regra que negou ("for 'get' @ L290").
        if (/permission-denied|insufficient permissions|for '\w+' @ L\d+/i.test(mensagem.text())) {
            problemas.push(`acesso negado pelo Firestore: ${mensagem.text()}`);
        }
    });
}

export const test = base.extend({
    /** Abre o app num navegador separado, um por pessoa. */
    abrirApp: async ({ browser }, usar, testInfo) => {
        const problemas = [];
        const contextos = [];
        await usar(async () => {
            const { contextOptions, ...opcoes } = testInfo.project.use;
            const context = await browser.newContext({ ...opcoes, ...contextOptions });
            contextos.push(context);
            await vigiar(context, problemas);
            return context.newPage();
        });
        await Promise.all(contextos.map((context) => context.close()));
        expect(problemas, 'erros vistos durante o percurso').toEqual([]);
    }
});

export { expect };

/** Pessoa nova a cada teste: os emuladores são compartilhados entre eles. */
export function novaPessoa(nome) {
    return { nome, email: `${randomUUID()}@exemplo.test`, senha: SENHA };
}

export async function criarConta(page, pessoa) {
    await page.goto('/');
    await page.getByRole('button', { name: 'Criar uma conta com e-mail' }).click();

    await page.locator('#signup-name').fill(pessoa.nome);
    await page.locator('#signup-email').fill(pessoa.email);
    await page.locator('#signup-pass').fill(pessoa.senha);
    await page.locator('#signup-pass2').fill(pessoa.senha);
    await page.getByRole('button', { name: 'Próximo' }).click();

    await page.locator('#signup-gender').selectOption('outro');
    await page.locator('#birth-day').fill('10');
    await page.locator('#birth-month').fill('5');
    await page.locator('#birth-year').fill('1995');
    await page.locator('#height').fill('175');
    await page.locator('#weight').fill('72');
    await page.locator('#accepted-legal').check();
    await page.getByRole('button', { name: 'Criar conta' }).click();

    // Clique de verdade: falha se a barra inferior cobrir o botão.
    const boasVindas = page.getByRole('dialog', { name: `Boas-vindas, ${pessoa.nome.split(' ')[0]}` });
    await boasVindas.getByRole('button', { name: 'Ir para o app' }).click();
    await expect(boasVindas).toBeHidden();
    await expect(aba(page, 'Home')).toBeVisible();
    // A Home abre assim que a conta existe, antes de o perfil ser gravado.
    await expect.poll(() => usuarioPorEmail(pessoa.email)).toBeTruthy();
}

export async function entrar(page, { email, senha }) {
    await page.locator('#login-email').fill(email);
    await page.locator('#login-password').fill(senha);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}

/** Botão da barra inferior: Novo, Treinos, Home, Histórico ou Perfil. */
export function aba(page, nome) {
    return page.getByRole('navigation').getByRole('button', { name: nome, exact: true });
}

/** Preenche e salva uma ficha a partir da tela "Criar Novo Treino". */
export async function montarFicha(page, { nome, exercicios }) {
    await page.getByLabel('Nome do Treino').fill(nome);
    for (const exercicio of exercicios) {
        await page.getByRole('button', { name: /adicionar.*exercício/i }).first().click();
        await page.getByLabel('Exercício', { exact: true }).fill(exercicio.nome);
        await page.getByLabel('Séries').fill(String(exercicio.series));
        await page.getByLabel('Repetições').fill(String(exercicio.repeticoes));
        await page.getByLabel(/Carga alvo/).fill(String(exercicio.carga));
        await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
    }
    await page.getByRole('button', { name: 'Salvar Treino' }).click();
    // A tela volta sozinha quando a gravação termina.
    await expect(page).not.toHaveURL(/\/create/);
}

/** Card de uma ficha em Meus Treinos. */
export function cardDaFicha(page, nome) {
    return page.getByRole('heading', { name: nome, exact: true });
}
