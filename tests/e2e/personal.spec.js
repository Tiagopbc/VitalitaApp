import { aba, cardDaFicha, criarConta, expect, montarFicha, novaPessoa, test } from './apoio/app.js';

test('personal: convida, o aluno se vincula e recebe a ficha', async ({ abrirApp }) => {
    const personal = await abrirApp();
    const aluno = await abrirApp();
    const nomeDoAluno = 'Caio Aluno';

    await Promise.all([
        criarConta(personal, novaPessoa('Duda Personal')),
        criarConta(aluno, novaPessoa(nomeDoAluno))
    ]);

    let codigo;
    await test.step('personal gera o convite', async () => {
        await personal.goto('/trainer');
        await personal.getByRole('button', { name: 'Convidar Aluno' }).click();
        const convite = personal.getByText(/^[A-Z0-9]{8}$/);
        await expect(convite).toBeVisible();
        codigo = await convite.innerText();
    });

    await test.step('aluno se vincula com o código', async () => {
        await aba(aluno, 'Perfil').click();
        await aluno.getByTestId('profile-primary-actions').getByRole('button', { name: 'Personal' }).click();
        await aluno.getByLabel('Código de convite').fill(codigo);
        await aluno.getByRole('button', { name: 'Confirmar Vínculo' }).click();
        await expect(aluno.getByTestId('top-banner')).toContainText('Personal vinculado');
    });

    await test.step('personal prescreve uma ficha', async () => {
        await personal.reload();
        await personal.getByRole('heading', { name: nomeDoAluno }).click();
        await personal.getByRole('button', { name: 'Prescrever Treino' }).click();
        await montarFicha(personal, {
            nome: 'Ficha do personal',
            exercicios: [{ nome: 'AGACHAMENTO', series: 3, repeticoes: 8, carga: 60 }]
        });
        await expect(personal).toHaveURL(/\/trainer$/);
    });

    await test.step('aluno vê a ficha marcada como do personal', async () => {
        // Reabre o app: a lista de fichas fica 5 minutos em cache na memória.
        await aluno.goto('/workouts');
        await expect(cardDaFicha(aluno, 'Ficha do personal')).toBeVisible();
        await expect(aluno.getByText('COACH', { exact: true })).toBeVisible();
    });
});
