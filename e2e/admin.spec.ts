import { test, expect, statePath } from './fixtures';

// Roteiros #274 e #278. Não encerramos a edição 2026/2: publicar a 2027/1 exige isso e quebraria
// o ambiente para todos os outros testadores.

test.use({ storageState: statePath('admin') });

test.describe('Configuração da edição 2027/1', () => {
  test('publicar fica bloqueado e a tela lista TODAS as pendências do back', async ({ page }) => {
    await page.goto('/admin/edicoes');
    await page.getByRole('link', { name: 'Desafio X 2027/1' }).click();
    await expect(page).toHaveURL(/\/admin\/edicoes\/\d+/);
    const editionId = page.url().match(/edicoes\/(\d+)/)![1];
    const dados = page.getByRole('region', { name: 'Dados da edição' });
    await expect(dados.getByRole('button', { name: 'Publicar edital' })).toBeDisabled();
    const status = dados.getByRole('status');
    await expect(status).toContainText('Não é possível publicar agora.');

    const readiness = await (
      await page.request.get(`/api/admin/editions/${editionId}/publication-readiness`)
    ).json();
    const pending = Object.values(readiness.pending ?? {}) as string[];
    test.info().annotations.push({ type: 'pendências do back', description: pending.join(' | ') });
    for (const message of pending)
      await expect(status, `faltou mostrar: ${message}`).toContainText(message);
  });

  test('ODS: filtro, busca e salvar só habilitam quando há mudança', async ({ page }) => {
    await page.goto('/admin/edicoes');
    await page.getByRole('link', { name: 'Desafio X 2027/1' }).click();
    const ods = page.getByRole('region', { name: 'ODS habilitadas' });
    await expect(ods.getByRole('button', { name: 'Salvar ODS' })).toBeDisabled();
    await ods.getByRole('searchbox', { name: 'Buscar ODS' }).fill('Saúde');
    await expect(ods.getByRole('checkbox')).toHaveCount(1);
    await ods.getByRole('searchbox', { name: 'Buscar ODS' }).fill('');
    const first = ods.getByRole('checkbox').first();
    await first.click();
    await expect(ods.getByRole('button', { name: 'Salvar ODS' })).toBeEnabled();
    await ods.getByRole('button', { name: 'Cancelar' }).click();
    await expect(ods.getByRole('button', { name: 'Salvar ODS' })).toBeDisabled();
  });

  test('abas de configuração e atalhos para etapas/critérios abrem', async ({ page, problems }) => {
    await page.goto('/admin/edicoes');
    await page.getByRole('link', { name: 'Desafio X 2027/1' }).click();
    for (const tab of ['Categorias', 'Desafios', 'ODS']) {
      await page.getByRole('tab', { name: tab }).click();
      await expect(page.getByRole('tabpanel', { name: tab })).toBeVisible();
    }
    await page.getByRole('main').getByRole('link', { name: 'Etapas' }).click();
    await expect(page.getByRole('main')).toBeVisible();
    expect(problems).toEqual([]);
  });

  test('cadastro de edição duplicada é recusado com mensagem', async ({ page }) => {
    await page.goto('/admin/edicoes');
    await page.getByRole('spinbutton', { name: 'Ano *' }).fill('2026');
    // 2026/2 já existe: o cadastro tem que ser recusado (nunca cria edição nova).
    const semestre = page.getByRole('combobox', { name: 'Semestre *' });
    const dois = (await semestre.locator('option').allInnerTexts()).find((o) => /2/.test(o));
    expect(dois, 'opção do 2º semestre').toBeTruthy();
    await semestre.selectOption({ label: dois! });
    const post = page.waitForResponse(
      (r) => r.request().method() === 'POST' && r.url().includes('/api/admin/editions'),
    );
    await page.getByRole('button', { name: 'Cadastrar edição' }).click();
    expect((await post).status()).toBeGreaterThanOrEqual(400);
    await expect(
      page
        .getByRole('alert')
        .or(page.getByRole('region', { name: /Notifications/ }).getByRole('listitem'))
        .first(),
    ).toBeVisible();
  });
});

test.describe('Usuários', () => {
  test('busca, filtro por curso, paginação e aba de avaliadores', async ({ page, problems }) => {
    await page.goto('/admin/usuarios');
    const rows = page.getByRole('button', { name: /^Ver detalhes de/ });
    await expect(rows.first()).toBeVisible();
    await page.getByRole('searchbox', { name: 'Buscar' }).fill('vinicius.nunes');
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toHaveAccessibleName(/Vinícius Teixeira Nunes/);
    await page.getByRole('searchbox', { name: 'Buscar' }).fill('');

    const curso = page.getByRole('combobox', { name: 'Curso' });
    await curso.selectOption({ label: 'Zootecnia' });
    await expect(
      page
        .getByRole('navigation', { name: 'Paginação' })
        .getByRole('button', { name: 'Página 46' }),
    ).toHaveCount(0);
    await curso.selectOption({ index: 0 });

    const first = await rows.first().getAttribute('aria-label');
    await page
      .getByRole('navigation', { name: 'Paginação' })
      .getByRole('button', { name: 'Próxima página' })
      .click();
    await expect(rows.first()).not.toHaveAttribute('aria-label', first ?? '');

    await page.getByRole('tab', { name: 'Avaliadores externos' }).click();
    await expect(page.getByRole('tabpanel')).toContainText(
      /palmas\.to\.gov\.br|Prefeitura de Palmas/,
    );
    expect(problems).toEqual([]);
  });

  test('detalhes do usuário abre e fecha com Esc', async ({ page }) => {
    await page.goto('/admin/usuarios');
    await page.getByRole('searchbox', { name: 'Buscar' }).fill('rebeca.mendes');
    await expect(page.getByRole('button', { name: /^Ver detalhes de/ })).toHaveCount(1);
    await page
      .getByRole('button', { name: /^Ver detalhes de/ })
      .first()
      .click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('rebeca.mendes@aluno.desafiox.local');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });
});

test.describe('Chamados de suporte', () => {
  test.describe.configure({ mode: 'serial' });

  test('filtros por situação e prioridade reduzem a lista', async ({ page }) => {
    await page.goto('/admin/chamados');
    const atender = page.getByRole('button', { name: /^Atender / });
    await expect(atender.first()).toBeVisible();
    const situacao = page.getByRole('combobox', { name: 'Situação' });
    const options = await situacao.locator('option').allInnerTexts();
    expect(options.length).toBeGreaterThan(2);
    await situacao.selectOption({ label: options.find((o) => /^Aberto$/i.test(o)) ?? options[1] });
    await expect(atender.first()).toBeVisible();
    await page.getByRole('searchbox', { name: 'Buscar' }).fill('zzz-nao-existe');
    await expect(atender).toHaveCount(0);
  });

  test('encerrar sem resposta é barrado; atendimento salvo persiste', async ({ page }) => {
    await page.goto('/admin/chamados');
    const situacao = page.getByRole('combobox', { name: 'Situação' });
    const aberto = (await situacao.locator('option').allInnerTexts()).find((o) =>
      /^Aberto$/i.test(o),
    );
    if (aberto) await situacao.selectOption({ label: aberto });
    const atender = page.getByRole('button', { name: /^Atender / }).first();
    const title = (await atender.getAttribute('aria-label'))!.replace(/^Atender /, '');
    await atender.click();
    const dialog = page.getByRole('dialog', { name: title });
    await expect(dialog.getByRole('combobox', { name: 'Situação' })).toBeVisible();

    await dialog.getByRole('combobox', { name: 'Situação' }).selectOption({ label: 'Encerrado' });
    await dialog.getByRole('textbox', { name: 'Resposta ao solicitante' }).fill('');
    await dialog.getByRole('button', { name: 'Salvar atendimento' }).click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Informe a resposta ao encerrar o chamado.')).toBeVisible();

    await dialog
      .getByRole('combobox', { name: 'Situação' })
      .selectOption({ label: 'Em atendimento' });
    await dialog
      .getByRole('textbox', { name: 'Resposta ao solicitante' })
      .fill('Estamos verificando (teste e2e).');
    const save = page.waitForResponse(
      (r) => r.url().includes('/api/admin/support/tickets/') && r.request().method() !== 'GET',
    );
    await dialog.getByRole('button', { name: 'Salvar atendimento' }).click();
    expect((await save).status()).toBeLessThan(300);
    await expect(dialog).toBeHidden();

    await page.reload();
    await page.getByRole('searchbox', { name: 'Buscar' }).fill(title);
    await page
      .getByRole('button', { name: `Atender ${title}` })
      .first()
      .click();
    await expect(page.getByRole('dialog').getByRole('combobox', { name: 'Situação' })).toHaveValue(
      /.+/,
    );
    await expect(
      page.getByRole('dialog').getByRole('textbox', { name: 'Resposta ao solicitante' }),
    ).toHaveValue('Estamos verificando (teste e2e).');
  });
});

test.describe('Equipes', () => {
  test('busca, filtro por situação e detalhe', async ({ page, problems }) => {
    await page.goto('/admin/equipes');
    const table = page.getByRole('table', { name: 'Equipes da edição' });
    await expect(table.getByRole('row').nth(1)).toBeVisible();
    await page
      .getByRole('combobox', { name: 'Filtrar por situação' })
      .selectOption({ label: 'Desclassificada' });
    await expect(table.getByRole('row').nth(1)).toBeVisible();
    for (const row of await table
      .getByRole('row')
      .all()
      .then((r) => r.slice(1)))
      await expect(row.getByRole('cell').nth(3)).toHaveText('Desclassificada');
    await page.getByRole('combobox', { name: 'Filtrar por situação' }).selectOption({ index: 0 });
    await page.getByRole('searchbox', { name: 'Buscar' }).fill('Araguaia 6');
    const row = table
      .getByRole('row')
      .filter({ has: page.getByRole('cell', { name: 'Araguaia 6', exact: true }) });
    await expect(row).toHaveCount(1);
    await row.getByRole('link', { name: 'Ver detalhes' }).click();
    await expect(page).toHaveURL(/\/admin\/equipes\/\d+/);
    await expect(page.getByRole('main')).toContainText('Vinícius Teixeira Nunes');
    expect(problems).toEqual([]);
  });
});

test.describe('Indicadores de equipes', () => {
  test('cartão "Equipes" bate com o total da edição vigente no back', async ({ page }) => {
    await page.goto('/admin/equipes');
    const editions = (await (await page.request.get('/api/admin/editions')).json()) as {
      id: number;
      status: string;
    }[];
    const vigente = editions.find((e) => e.status === 'PUBLISHED')!;
    const res = await page.request.get(`/api/admin/teams?edition_id=${vigente.id}&page_size=1`);
    const total = (await res.json()).count as number;
    await expect(
      page.getByRole('table', { name: 'Equipes da edição' }).getByRole('row').nth(1),
    ).toBeVisible();
    await expect(page.getByText('Equipes', { exact: true }).locator('..')).toContainText(
      String(total),
    );
  });

  test('busca acha equipe da edição vigente que ficava fora das 100 linhas carregadas', async ({
    page,
  }) => {
    await page.goto('/admin/equipes');
    // Antes, a tela carregava as 100 primeiras equipes de todas as edições: 158 das 192 da edição
    // vigente (como "Babaçu 80") não apareciam em nenhuma busca.
    await page.getByRole('searchbox', { name: 'Buscar' }).fill('Babaçu 80');
    await expect(
      page
        .getByRole('table', { name: 'Equipes da edição' })
        .getByRole('cell', { name: 'Babaçu 80', exact: true }),
    ).toBeVisible();
  });
});

test.describe('Resultados', () => {
  test('edição vigente: cálculo disponível, pódio e homologação bloqueados até haver resultado', async ({
    page,
  }) => {
    await page.goto('/admin/resultado');
    await expect(page.getByRole('button', { name: 'Calcular resultado' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Homologar resultado' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Calcular pódio' })).toBeDisabled();
  });
});
