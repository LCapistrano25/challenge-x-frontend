import { test, expect, statePath } from './fixtures';

// Roteiro #275. Na edição vigente a formação de equipes já encerrou: a tela tem que deixar isso claro
// e não pode deixar ninguém entrar, sair ou convidar.

test.describe('Líder de equipe', () => {
  test.use({ storageState: statePath('liderCompleta') });

  test('vê integrantes, vagas, pendências e o motivo de convidar estar bloqueado', async ({
    page,
    problems,
  }) => {
    await page.goto('/academico/equipe');
    await expect(page.getByRole('heading', { name: 'Minha equipe', level: 1 })).toBeVisible();
    await expect(page.getByText('Você é líder')).toBeVisible();
    const members = page
      .getByRole('region', { name: 'Integrantes da equipe' })
      .getByRole('listitem');
    await expect(members.first()).toBeVisible();
    const count = await members.count();
    await expect(page.getByText(new RegExp(`${count} de 5 estudantes`))).toBeVisible();
    const invite = page.getByRole('region', { name: 'Convidar estudante' });
    await expect(invite.getByRole('button', { name: 'Enviar convite' })).toBeDisabled();
    await expect(invite).toContainText('só pode mudar durante a formação');
    await expect(page.getByRole('button', { name: 'Sair da equipe' })).toBeDisabled();
    expect(problems).toEqual([]);
  });

  test('copiar código da equipe dá retorno visível', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/academico/equipe');
    await page.getByRole('button', { name: 'Copiar código' }).click();
    await expect(
      page
        .getByRole('region', { name: /Notifications/ })
        .getByRole('listitem')
        .first(),
    ).toBeVisible();
    const code = await page.evaluate(() => navigator.clipboard.readText());
    expect(code).toMatch(/^[A-Z0-9]{6}$/);
  });

  test('banner mostra a edição completa (ano/semestre)', async ({ page }) => {
    await page.goto('/academico');
    await expect(page.getByRole('banner')).toContainText('2026/2');
    // A área do usuário mostra só "Edição 2026": ambígua quando há duas edições no ano.
    await expect(page.getByRole('banner').getByText(/Edição 2026(?!\/)/)).toHaveCount(0);
  });

  test('transferir liderança abre diálogo e pode ser cancelado', async ({ page }) => {
    await page.goto('/academico/equipe');
    await page.getByRole('button', { name: 'Transferir liderança' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.getByText('Você é líder')).toBeVisible();
  });
});

test.describe('Integrante (não líder)', () => {
  test.use({ storageState: statePath('integrante') });

  test('não vê ações de líder', async ({ page }) => {
    await page.goto('/academico/equipe');
    await expect(page.getByRole('heading', { name: 'Minha equipe', level: 1 })).toBeVisible();
    await expect(page.getByText('Você é líder')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Editar informações' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Transferir liderança' })).toHaveCount(0);
  });
});

test.describe('Líder de equipe incompleta', () => {
  test.use({ storageState: statePath('liderIncompleta') });

  test('é avisado de que a equipe está abaixo do mínimo', async ({ page }) => {
    await page.goto('/academico/equipe');
    await expect(page.getByText(/2 de 5 estudantes/)).toBeVisible();
    // Mínimo da edição é 3: a tela precisa alertar, não só mostrar o número.
    await expect(page.getByText(/incomplet|mínimo|abaixo/i).first()).toBeVisible();
  });
});

test.describe('Equipe desclassificada', () => {
  test.use({ storageState: statePath('desclassificada') });

  test('home deixa claro que a equipe foi desclassificada', async ({ page }) => {
    await page.goto('/academico');
    await expect(page.getByText('Equipe desclassificada')).toBeVisible();
  });

  test('não oferece enviar entrega', async ({ page }) => {
    await page.goto('/academico/projeto');
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('link', { name: /^(Enviar|Atualizar) entrega/ })).toHaveCount(0);
  });
});

test.describe('Pedido de liderança pendente', () => {
  test.use({ storageState: statePath('liderancaPendente') });

  test('aluno vê que o pedido está aguardando o professor', async ({ page }) => {
    await page.goto('/academico/equipe');
    await expect(page.getByRole('heading', { name: 'Minha equipe', level: 1 })).toBeVisible();
    await expect(
      page
        .getByText(/lideran[çc]a/i)
        .filter({ hasText: /aguard|pendente|análise/i })
        .first(),
    ).toBeVisible();
  });
});

test.describe('Aluno sem equipe com pedido de entrada', () => {
  test.use({ storageState: statePath('pedidoPendente') });

  test('vê o pedido aguardando e a busca bloqueada pelo prazo', async ({ page }) => {
    await page.goto('/academico');
    await expect(page.getByText(/solicitação para a equipe .+ está aguardando/i)).toBeVisible();
    await page.goto('/academico/equipe/buscar');
    await expect(
      page.getByText('Não é mais possível criar equipes nem solicitar entrada'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Criar equipe' })).toBeDisabled();
    const pedir = page.getByRole('button', { name: /^Solicitar entrada em/ });
    await expect(pedir.first()).toBeDisabled();
  });
});

test.describe('Aluno sem equipe e sem pendências', () => {
  test.use({ storageState: statePath('semEquipe') });

  test('home e equipe orientam o próximo passo sem ações impossíveis', async ({ page }) => {
    await page.goto('/academico/equipe');
    await expect(page.getByText('Você ainda não participa de uma equipe')).toBeVisible();
    // Prazo encerrado: oferecer "Criar equipe" como link ativo leva a um beco sem saída.
    await page.goto('/academico');
    await expect(page.getByText(/Encerrado/).first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'Criar minha equipe' })).toHaveCount(0);
  });

  test('menu do aluno sem equipe não leva a telas quebradas', async ({ page, problems }) => {
    for (const path of ['/academico/projeto', '/academico/notas', '/academico/avaliacao-membro']) {
      await page.goto(path);
      await expect(page.getByRole('main')).toBeVisible();
      await expect(page.getByRole('main')).not.toContainText(
        /erro inesperado|something went wrong/i,
      );
    }
    expect(problems).toEqual([]);
  });
});

test.describe('Convite pendente depois do prazo', () => {
  test.describe.configure({ mode: 'serial' });
  test.use({ storageState: statePath('convitePendente') });

  test('aceitar convite vencido não coloca o aluno na equipe e explica o porquê', async ({
    page,
  }) => {
    await page.goto('/academico');
    const card = page.getByRole('region', { name: 'Convites e solicitações' });
    const accept = card.getByRole('button', { name: /^Aceitar convite da equipe/ });
    await expect(accept).toBeVisible();
    if (await accept.isDisabled()) return; // a tela já impede: ótimo

    const response = page.waitForResponse((r) => r.url().includes('/respond'));
    await accept.click();
    const res = await response;
    test
      .info()
      .annotations.push({ type: 'resposta', description: `${res.status()} ${await res.text()}` });
    await expect(
      page
        .getByRole('region', { name: /Notifications/ })
        .getByRole('listitem')
        .first(),
    ).toBeVisible();
    await page.goto('/academico/equipe');
    await expect(page.getByText('Você ainda não participa de uma equipe')).toBeVisible();
  });
});
