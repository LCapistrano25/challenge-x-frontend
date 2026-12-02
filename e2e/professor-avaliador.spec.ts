import type { Page } from '@playwright/test';
import { test, expect, statePath } from './fixtures';

// Roteiro #277. A avaliação da Ideação fica aberta até D+10 da carga.

test.describe('Professor com avaliações a fazer', () => {
  test.use({ storageState: statePath('profJulia') });

  test('painel lista entregas e o filtro de status funciona', async ({ page, problems }) => {
    await page.goto('/professor');
    const links = page.getByRole('link', { name: /^Avaliar entrega/ });
    await expect(links.first()).toBeVisible();
    const status = page.getByRole('combobox', { name: 'Status da entrega' });
    const options = await status.locator('option').allInnerTexts();
    expect(options.length).toBeGreaterThan(1);
    await status.selectOption({ index: 1 });
    await expect(page.getByRole('main')).toBeVisible();
    await status.selectOption({ index: 0 });
    await expect(links.first()).toBeVisible();
    expect(problems).toEqual([]);
  });

  test('link de avaliar diz o nome da etapa, não só o número', async ({ page }) => {
    await page.goto('/professor');
    await expect(page.getByRole('link', { name: /^Avaliar entrega/ }).first()).toBeVisible();
    // Hoje o nome acessível termina em "etapa 2"; quem usa leitor de tela não sabe qual etapa é.
    await expect(
      page.getByRole('link', { name: /^Avaliar entrega.*(Ideação|Protótipo|Pitch)/ }).first(),
    ).toBeVisible();
  });

  test.describe('avaliação de uma entrega', () => {
    test.describe.configure({ mode: 'serial' });

    async function openPending(page: Page) {
      await page.goto('/professor');
      const status = page.getByRole('combobox', { name: 'Status da entrega' });
      const pendente = (await status.locator('option').allInnerTexts()).find((t) =>
        /pendente/i.test(t),
      );
      if (pendente) await status.selectOption({ label: pendente });
      const link = page.getByRole('link', { name: /^Avaliar entrega/ }).first();
      await link.click();
      await expect(page.getByRole('heading', { name: 'Rubrica da etapa' })).toBeVisible();
      if (!(await page.getByRole('button', { name: 'Publicar avaliação' }).isVisible()))
        test.skip(true, 'Sem entrega pendente ou avaliação fechada (D+10).');
      return page.url();
    }

    let url = '';

    test('nota acima do máximo é barrada e total é recalculado', async ({ page }) => {
      url = await openPending(page);
      const rows = page.getByRole('textbox', { name: /^Nota:/ });
      await rows.first().waitFor(); // count() não espera a rubrica renderizar
      const n = await rows.count();
      await rows.first().fill('11');
      await rows.first().blur();
      await expect(page.getByText(/entre 0 e|máximo|inválid/i).first()).toBeVisible();
      for (let i = 0; i < n; i++) await rows.nth(i).fill('10');
      await expect(page.getByText(/Total da avaliação/).locator('..')).toContainText(
        /3,0 \/ 3,0|4,0 \/ 4,0/,
      );
      for (let i = 0; i < n; i++) await rows.nth(i).fill('5');
      await expect(page.getByText(/Total da avaliação/).locator('..')).toContainText(
        /1,5 \/ 3,0|2,0 \/ 4,0/,
      );
    });

    test('rascunho salvo continua lá depois de recarregar', async ({ page }) => {
      test.skip(!url, 'depende do teste anterior');
      await page.goto(url);
      const rows = page.getByRole('textbox', { name: /^Nota:/ });
      await rows.first().waitFor(); // count() não espera a rubrica renderizar
      const n = await rows.count();
      for (let i = 0; i < n; i++) await rows.nth(i).fill(String(6 + (i % 3)));
      await page
        .getByRole('textbox', { name: 'Feedback textual à equipe' })
        .fill('Rascunho do teste e2e.');
      const save = page.waitForResponse(
        (r) => r.url().includes('/evaluation') && r.request().method() !== 'GET',
      );
      await page.getByRole('button', { name: 'Salvar rascunho' }).click();
      const saved = await save;
      expect(saved.status()).toBeLessThan(300);
      // Confere no back o que ficou gravado, para separar defeito de tela de defeito de API.
      const [, projectId, stageId] = url.match(/projetos\/(\d+)\/etapas\/(\d+)/) ?? [];
      const stored = await page.request.get(
        `/api/projects/${projectId}/stages/${stageId}/evaluation`,
      );
      test.info().annotations.push(
        {
          type: 'salvar',
          description: `${saved.request().method()} ${saved.status()} ${saved.request().postData()}`,
        },
        {
          type: 'GET depois de salvar',
          description: `${stored.status()} ${(await stored.text()).slice(0, 600)}`,
        },
      );
      await page.reload();
      await expect(rows.first()).toHaveValue(/^6([,.]0)?$/);
      await expect(page.getByRole('textbox', { name: 'Feedback textual à equipe' })).toHaveValue(
        'Rascunho do teste e2e.',
      );
    });

    test('publicar pede confirmação e trava a avaliação', async ({ page }) => {
      test.skip(!url, 'depende do teste anterior');
      await page.goto(url);
      await page.getByRole('button', { name: 'Publicar avaliação' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog, 'publicar é definitivo: deveria confirmar').toBeVisible();
      const publish = page.waitForResponse(
        (r) => r.url().includes('/evaluation') && r.request().method() !== 'GET',
      );
      await dialog.getByRole('button', { name: /publicar|confirmar/i }).click();
      expect((await publish).status()).toBeLessThan(300);
      await page.reload();
      await expect(page.getByRole('button', { name: 'Publicar avaliação' })).toHaveCount(0);
      await expect(page.getByRole('textbox', { name: /^Nota:/ }).first()).toBeDisabled();
    });
  });

  test('pedidos de liderança e observações abrem sem erro', async ({ page, problems }) => {
    await page.goto('/professor/lideranca');
    await expect(page.getByRole('main')).toBeVisible();
    await page.goto('/professor/integrantes');
    await expect(page.getByRole('combobox', { name: 'Equipe' })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Carregando' })).toHaveCount(0, {
      timeout: 30_000,
    });
    expect(problems).toEqual([]);
  });
});

test.describe('Professor em dois cursos', () => {
  test.use({ storageState: statePath('profJoao') });

  test('consegue alternar entre os cursos vinculados', async ({ page }) => {
    await page.goto('/professor');
    const curso = page.getByRole('combobox', { name: 'Curso vinculado' });
    await expect(curso.locator('option')).not.toHaveCount(0);
    const opts = (await curso.locator('option').allInnerTexts()).join('|');
    expect(opts).toMatch(/Administração/);
    expect(opts).toMatch(/Agronomia/);
    await curso.selectOption({ label: 'Agronomia' });
    await expect(curso).toHaveValue(/.+/);
    await expect(page.getByRole('main')).not.toContainText(/erro/i);
  });
});

test.describe('Avaliador externo da edição vigente', () => {
  test.use({ storageState: statePath('avaliadorVigente') });

  test('vê aviso claro enquanto o formulário final não foi publicado', async ({ page }) => {
    await page.goto('/avaliador');
    await expect(
      page.getByRole('heading', { name: 'Avaliação final ainda não liberada' }),
    ).toBeVisible();
  });

  test('home tem um título de página (h1)', async ({ page }) => {
    await page.goto('/avaliador');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  });

  test('minhas avaliações abre sem erro', async ({ page, problems }) => {
    await page.goto('/avaliador/avaliacoes');
    await expect(page.getByRole('main')).toBeVisible();
    expect(problems).toEqual([]);
  });

  test('não acessa o painel administrativo', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).not.toHaveURL(/\/admin(\/|$)/);
  });
});
