import { test, expect } from './fixtures';

test.describe('Área pública (sem login)', () => {
  test('home mostra a etapa atual, cronograma e projetos', async ({ page, problems }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Desafio X', level: 1 })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Etapa atual' })).toBeVisible();
    // No celular o cronograma pode ficar recolhido; no desktop mostra as 5 etapas.
    if (!test.info().project.use.isMobile)
      await expect(
        page.getByRole('list', { name: 'Cronograma da edição' }).getByRole('listitem'),
      ).toHaveCount(5);
    // No celular o link fica no menu recolhido.
    if (!test.info().project.use.isMobile)
      await expect(page.getByRole('link', { name: 'Login' })).toBeVisible();
    expect(problems).toEqual([]);
  });

  test('vitrine: busca, filtro por curso e paginação', async ({ page, problems }) => {
    await page.goto('/projetos');
    const total = page.getByRole('heading', { level: 2, name: /projetos?$/ });
    await expect(total).toBeVisible();
    const before = await total.innerText();

    const filtros = page.getByRole('button', { name: 'Filtros' });

    if (await filtros.isVisible()) await filtros.click(); // celular: filtros atrás do botão

    await page.getByRole('combobox', { name: 'Curso' }).selectOption('Agronomia');
    await expect(total).not.toHaveText(before);
    for (const card of await page.getByRole('article').all())
      await expect(card).toContainText('Agronomia');

    await page.getByRole('combobox', { name: 'Curso' }).selectOption({ index: 0 });
    await expect(total).toHaveText(before);

    await page.getByRole('searchbox', { name: 'Buscar projeto' }).fill('zzzz-nao-existe');
    await expect(page.getByRole('article')).toHaveCount(0);
    await expect(page.getByText(/nenhum projeto/i)).toBeVisible();
    await page.getByRole('searchbox', { name: 'Buscar projeto' }).fill('');

    const pager = page.getByRole('navigation', { name: 'Paginação dos projetos' });
    const firstTitle = await page.getByRole('article').first().getByRole('heading').innerText();
    await pager.getByRole('button', { name: 'Próxima' }).click();
    await expect(pager).toContainText('Página 2');
    await expect(page.getByRole('article').first().getByRole('heading')).not.toHaveText(firstTitle);
    expect(problems).toEqual([]);
  });

  test('projeto da vitrine sempre tem integrantes', async ({ page }) => {
    await page.goto('/projetos');
    await expect(page.getByRole('article').first()).toBeVisible();
    const vazios = await page
      .getByRole('article')
      .filter({ hasText: /^.*\b0 integrantes\b/ })
      .allInnerTexts();
    expect(
      vazios.map((t) => t.split('\n')[0]),
      'projetos públicos com "0 integrantes"',
    ).toEqual([]);
  });

  test('detalhe do projeto abre e volta para a vitrine', async ({ page, problems }) => {
    await page.goto('/projetos');
    const card = page.getByRole('article').nth(2);
    const title = await card.getByRole('heading').innerText();
    await card.getByRole('link', { name: /^Ver projeto/ }).click();
    await expect(page).toHaveURL(/\/projetos\/\d+/);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/projetos$/);
    expect(problems).toEqual([]);
  });

  test('acervo mostra vencedores das edições encerradas e projetos passados', async ({
    page,
    problems,
  }) => {
    await page.goto('/acervo');
    const winners = page.getByRole('tabpanel', { name: 'Vencedores' });
    await expect(winners.getByRole('region', { name: /2025\/2/ })).toBeVisible();
    await expect(winners.getByRole('region', { name: /2026\/1/ })).toBeVisible();
    await expect(winners.getByRole('region', { name: /2025\/2/ })).not.toContainText('Em breve');
    await page.getByRole('tab', { name: 'Projetos passados' }).click();
    await expect(page.getByRole('tabpanel', { name: 'Projetos passados' })).toBeVisible();
    expect(problems).toEqual([]);
  });

  test('rota inexistente mostra página 404 com caminho de volta', async ({ page }) => {
    await page.goto('/rota-que-nao-existe');
    await expect(page.getByText(/não encontrad|404/i).first()).toBeVisible();
    await expect(page.getByRole('link').first()).toBeVisible();
  });

  test('layout sem rolagem horizontal', async ({ page }) => {
    for (const path of ['/', '/projetos', '/acervo', '/login']) {
      await page.goto(path);
      await expect(page.locator('main')).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `${path} rola na horizontal`).toBeLessThanOrEqual(1);
    }
  });
});
