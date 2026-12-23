import { aba, cardDaFicha, criarConta, expect, novaPessoa, test } from './apoio/app.js';

test('fichas: usar um modelo pronto, editar, duplicar e excluir', async ({ abrirApp }) => {
    const page = await abrirApp();
    await criarConta(page, novaPessoa('Bia Teste'));

    const abrirOpcoes = (nome) => page.getByRole('button', { name: `Abrir opções de ${nome}`, exact: true }).click();

    await test.step('usar um modelo pronto', async () => {
        await aba(page, 'Treinos').click();
        await page.getByRole('button', { name: 'Ver modelos prontos' }).click();
        await page.getByRole('button', { name: 'Usar este treino' }).first().click();
        await expect(page.getByRole('button', { name: 'INICIAR' })).toHaveCount(1);
    });

    await test.step('editar', async () => {
        await page.getByRole('button', { name: /^Abrir opções de/ }).click();
        await page.getByRole('button', { name: 'Editar', exact: true }).click();
        await expect(page).toHaveURL(/\/create\?editId=/);
        await page.getByLabel('Nome do Treino').fill('Minha ficha');
        await page.getByRole('button', { name: 'Salvar Treino' }).click();
        await expect(page).toHaveURL(/\/workouts$/);
        await expect(cardDaFicha(page, 'Minha ficha')).toBeVisible();
    });

    await test.step('duplicar', async () => {
        await abrirOpcoes('Minha ficha');
        await page.getByRole('button', { name: 'Duplicar' }).click();
        await expect(cardDaFicha(page, 'Minha ficha (Cópia)')).toBeVisible();
    });

    await test.step('excluir', async () => {
        await abrirOpcoes('Minha ficha (Cópia)');
        await page.getByRole('button', { name: 'Excluir' }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click();
        await expect(cardDaFicha(page, 'Minha ficha (Cópia)')).toBeHidden();

        await page.reload();
        await expect(cardDaFicha(page, 'Minha ficha')).toBeVisible();
        await expect(cardDaFicha(page, 'Minha ficha (Cópia)')).toBeHidden();
    });
});
