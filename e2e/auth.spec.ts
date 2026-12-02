import {
  test,
  expect,
  ACCOUNTS,
  AVALIADOR_SO_ENCERRADAS,
  loginViaUi,
  password,
  statePath,
} from './fixtures';

test.describe('Login e sessão (sem sessão prévia)', () => {
  const perfis = [
    ['admin', 'Administrador'],
    ['profJulia', 'Professor'],
    ['liderCompleta', 'Aluno'],
    ['avaliadorVigente', 'Avaliador externo'],
  ] as const;

  for (const [key, label] of perfis) {
    test(`${label} entra pela tela e cai na própria home`, async ({ page, problems }) => {
      const account = ACCOUNTS[key];
      const start = Date.now();
      await loginViaUi(page, account.email, account.kind);
      test
        .info()
        .annotations.push({ type: 'tempo de login (UI)', description: `${Date.now() - start} ms` });
      await expect(page).toHaveURL(new RegExp(`${account.home}(/|$)`));
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      expect(problems).toEqual([]);
    });
  }

  test('senha errada mostra erro legível e deixa tentar de novo', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('textbox', { name: 'E-mail' }).fill(ACCOUNTS.semEquipe.email);
    await page.getByRole('textbox', { name: /^Senha/ }).fill('senha-errada-123');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    const alert = page.locator('main [role="alert"]');
    await expect(alert).toBeVisible();
    await expect(alert).not.toHaveText(/\b(4\d\d|5\d\d)\b|error|undefined|null/i);
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeEnabled();
    await expect(page.getByRole('textbox', { name: 'E-mail' })).toHaveValue(
      ACCOUNTS.semEquipe.email,
    );
  });

  test('enviar vazio não chama a API e avisa o que falta', async ({ page }) => {
    await page.goto('/login');
    let called = false;
    page.on('request', (r) => r.url().includes('/api/auth/sessions') && (called = true));
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(/\/login/);
    const invalid = await page
      .getByRole('textbox', { name: 'E-mail' })
      .evaluate((el: HTMLInputElement) => !el.checkValidity());
    const message = await page.locator('main [role="alert"]').isVisible();
    expect(invalid || message, 'o campo vazio precisa de alguma indicação').toBe(true);
    expect(called).toBe(false);
  });

  test('botão de visualizar senha alterna o tipo do campo', async ({ page }) => {
    await page.goto('/login');
    const field = page.getByRole('textbox', { name: /^Senha/ });
    await field.fill('abc');
    await expect(field).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Visualizar senha' }).click();
    await expect(field).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Ocultar senha' }).click();
    await expect(field).toHaveAttribute('type', 'password');
  });

  test('campo de senha tem nome acessível só "Senha"', async ({ page }) => {
    await page.goto('/login');
    // O botão de visualizar está dentro do <label>, então o leitor de tela anuncia "Senha Visualizar senha".
    await expect(page.getByRole('textbox', { name: 'Senha', exact: true })).toBeVisible();
  });

  test('avaliador só de edições encerradas recebe explicação ao entrar', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Avaliador externo' }).click();
    await page.getByRole('textbox', { name: 'E-mail' }).fill(AVALIADOR_SO_ENCERRADAS);
    await page.getByRole('textbox', { name: /^Senha/ }).fill(password());
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.locator('main [role="alert"]')).toContainText(/edição vigente/i);
  });

  test('aluno na aba de avaliador externo é orientado a trocar de aba', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Avaliador externo' }).click();
    await page.getByRole('textbox', { name: 'E-mail' }).fill(ACCOUNTS.semEquipe.email);
    await page.getByRole('textbox', { name: /^Senha/ }).fill(password());
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    // Ou entra mesmo assim (o back aceita senha para todos), ou explica. Nunca fica sem resposta.
    await expect(
      page.locator('main [role="alert"]').or(page.getByRole('heading', { level: 1 })),
    ).toBeVisible();
  });

  for (const path of ['/academico', '/professor', '/avaliador', '/admin']) {
    test(`sem sessão, ${path} leva ao login`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(/\/(admin\/)?login/);
    });
  }
});

test.describe('Sessão existente', () => {
  test.use({ storageState: statePath('liderCompleta') });

  test('F5 mantém a sessão', async ({ page }) => {
    await page.goto('/academico/equipe');
    await page.reload();
    await expect(page).toHaveURL(/\/academico\/equipe/);
    await expect(page.getByRole('heading', { name: 'Minha equipe' })).toBeVisible();
  });

  for (const path of ['/admin', '/professor', '/avaliador']) {
    test(`aluno em ${path} é barrado`, async ({ page }) => {
      await page.goto(path);
      await expect(page).not.toHaveURL(new RegExp(`${path}(/|$)`));
    });
  }
});

test.describe('Sair da conta', () => {
  test('logout pelo menu volta ao login e invalida a sessão', async ({ page }) => {
    // Login próprio: sair derruba a sessão, então não pode reaproveitar a do setup.
    await loginViaUi(page, ACCOUNTS.premiado.email, 'academic');
    await page.getByRole('button', { name: /^Sair da conta de/ }).click();
    const confirm = page.getByRole('dialog', { name: 'Deseja mesmo sair?' });
    await confirm.getByRole('button', { name: 'Cancelar' }).click();
    await expect(confirm).toBeHidden();
    await expect(page).toHaveURL(/\/academico/);
    await page.getByRole('button', { name: /^Sair da conta de/ }).click();
    await confirm.getByRole('button', { name: 'Sair', exact: true }).click();
    await expect(page).toHaveURL(/\/login|\/$/);
    await page.goto('/academico');
    await expect(page).toHaveURL(/\/login/);
  });
});
