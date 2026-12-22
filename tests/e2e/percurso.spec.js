import {
    aba, cardDaFicha, criarConta, entrar, expect, montarFicha, novaPessoa, test
} from './apoio/app.js';
import { sessoesDe, treinosAtivosDe, usuarioPorEmail } from './apoio/firestore.js';

const FICHA = {
    nome: 'Treino A',
    exercicios: [
        { nome: 'SUPINO RETO', series: 2, repeticoes: 10, carga: 40 },
        { nome: 'REMADA CURVADA', series: 1, repeticoes: 12, carga: 30 }
    ]
};

test('do cadastro ao histórico: a pessoa cria, treina, confere e volta', async ({ abrirApp }) => {
    const page = await abrirApp();
    const pessoa = novaPessoa('Ana Teste');

    await test.step('páginas legais abrem sem login', async () => {
        await page.goto('/privacy');
        await expect(page.getByRole('heading', { name: 'Política de Privacidade' })).toBeVisible();
        await page.goto('/terms');
        await expect(page.getByRole('heading', { name: 'Termos de Uso' })).toBeVisible();
    });

    await test.step('rota protegida leva ao login', async () => {
        await page.goto('/history');
        await expect(page).toHaveURL(/\/login$/);
    });

    await test.step('cadastro', async () => {
        await criarConta(page, pessoa);
        await expect(page.getByRole('heading', { name: /, Ana$/ })).toBeVisible();
    });
    const { id: uid } = await usuarioPorEmail(pessoa.email);

    await test.step('criar ficha', async () => {
        await aba(page, 'Novo').click();
        await montarFicha(page, FICHA);
        await aba(page, 'Treinos').click();
        await expect(cardDaFicha(page, FICHA.nome)).toBeVisible();
    });

    const cards = page.getByTestId('exercise-card');
    const supino = cards.filter({ hasText: 'SUPINO RETO' });

    await test.step('treinar no modo normal', async () => {
        await page.getByRole('button', { name: 'INICIAR' }).click();
        await expect(page).toHaveURL(/\/execute\//);
        await expect(cards).toHaveCount(2);
        // A carga alvo da ficha já vem preenchida; a pessoa sobe um degrau.
        await expect(supino.getByText('40', { exact: true })).toBeVisible();
        await supino.getByRole('button', { name: 'Aumentar peso' }).click();
        await supino.getByRole('button', { name: /Concluir série 1/ }).click();
        await supino.getByRole('button', { name: /Concluir série 2/ }).click();
        await expect(supino.getByTestId('set-summary')).toHaveText('2 de 2 séries feitas');
    });

    await test.step('recarregar no meio do treino não perde as séries', async () => {
        await expect.poll(async () => {
            const [ativo] = await treinosAtivosDe(uid);
            return ativo?.exercises[0].sets.filter((serie) => serie.completed).length;
        }).toBe(2);
        await page.reload();
        await expect(page).toHaveURL(/\/execute\//);
        await expect(supino.getByTestId('set-summary')).toHaveText('2 de 2 séries feitas');
        // O aparelho e a nuvem têm as mesmas séries: não há versão a escolher.
        await expect(page.getByRole('button', { name: 'Continuar recomendado' })).toHaveCount(0);
    });

    await test.step('terminar no Modo Foco', async () => {
        await page.getByRole('button', { name: 'FOCO' }).click();
        await expect(page.getByTestId('workout-execution-page')).toHaveAttribute('data-focus-mode', 'true');
        await expect(cards).toHaveCount(1);
        await page.getByRole('button', { name: 'Próximo' }).click();
        await expect(cards).toContainText('REMADA CURVADA');
        await cards.getByRole('button', { name: /Concluir série 1/ }).click();
        await expect(cards.getByTestId('set-summary')).toHaveText('1 de 1 séries feitas');
    });

    await test.step('finalizar grava uma sessão e encerra o treino ativo', async () => {
        await page.getByTestId('workout-finish-footer').getByRole('button').click();
        // Expressão frouxa de propósito: a redação da confirmação pode mudar.
        await page.getByRole('button', { name: /^(confirmar|finalizar)( mesmo assim)?$/i }).click();

        await expect.poll(() => sessoesDe(uid)).toHaveLength(1);
        await expect.poll(() => treinosAtivosDe(uid)).toHaveLength(0);

        const [sessao] = await sessoesDe(uid);
        expect(sessao.templateName).toBe(FICHA.nome);
        const series = sessao.exercises.map(({ name, sets }) => ({
            name, feitas: sets.filter((serie) => serie.completed).length, carga: Number(sets[0].weight)
        }));
        expect(series[0]).toMatchObject({ name: 'SUPINO RETO', feitas: 2 });
        expect(series[0].carga).toBeGreaterThan(40);
        expect(series[1]).toMatchObject({ name: 'REMADA CURVADA', feitas: 1, carga: 30 });
    });

    await test.step('registrar cardio pela Home', async () => {
        await page.goto('/');
        await page.getByRole('button', { name: 'Registrar cardio' }).click();
        await page.getByLabel(/Duração/).fill('25');
        await page.getByRole('button', { name: 'Salvar Treino' }).click();
        await expect.poll(() => sessoesDe(uid)).toHaveLength(2);
    });

    await test.step('os dois treinos aparecem no histórico', async () => {
        await aba(page, 'Histórico').click();
        await page.getByRole('button', { name: 'Diário' }).click();
        const historico = page.getByTestId('history-page');
        await expect(historico.getByText(/25 min/).first()).toBeVisible();
        await historico.getByRole('heading', { name: FICHA.nome }).click();
        await expect(page.getByText('REMADA CURVADA').first()).toBeVisible();
        await page.getByRole('button', { name: 'Fechar' }).first().click();
    });

    await test.step('editar o perfil e trocar o tema', async () => {
        await aba(page, 'Perfil').click();
        await expect(page.getByRole('button', { name: /^Treinos\s*2$/ })).toBeVisible();
        await page.getByRole('button', { name: 'Editar perfil' }).click();
        await page.locator('#profile-name').fill('Ana Silva');
        await page.getByRole('button', { name: 'Salvar Alterações' }).click();
        await expect(page.locator('#profile-name')).toBeHidden();
        await page.getByRole('button', { name: 'Claro' }).click();

        await page.reload();
        await expect(page.getByRole('heading', { name: 'Ana Silva' })).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    });

    await test.step('página de métodos', async () => {
        await page.goto('/methods');
        await expect(page.getByRole('heading', { name: 'Métodos de Treino' })).toBeVisible();
    });

    await test.step('sair e entrar de novo', async () => {
        await page.goto('/profile');
        await page.getByRole('button', { name: 'Sair da Conta' }).click();
        await expect(page).toHaveURL(/\/login$/);

        await entrar(page, { ...pessoa, senha: 'errada#1A' });
        await expect(page.getByText('E-mail ou senha incorretos.')).toBeVisible();

        await entrar(page, pessoa);
        await aba(page, 'Treinos').click();
        await expect(cardDaFicha(page, FICHA.nome)).toBeVisible();
    });
});
