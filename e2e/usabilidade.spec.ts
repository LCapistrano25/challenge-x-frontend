import AxeBuilder from '@axe-core/playwright';
import { test, expect, statePath, type AccountKey } from './fixtures';

const PAGES: [AccountKey | null, string][] = [
  [null, '/'],
  [null, '/login'],
  [null, '/projetos'],
  ['liderCompleta', '/academico'],
  ['liderCompleta', '/academico/equipe'],
  ['liderCompleta', '/academico/projeto'],
  ['profJulia', '/professor'],
  ['avaliadorVigente', '/avaliador'],
  ['admin', '/admin'],
  ['admin', '/admin/usuarios'],
];

for (const [account, path] of PAGES) {
  test.describe(`${path}${account ? ` (${account})` : ''}`, () => {
    if (account) test.use({ storageState: statePath(account) });

    test('sem violações de acessibilidade graves', async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('main')).toBeVisible();
      await expect(page.getByRole('status').filter({ hasText: /Carregando/ })).toHaveCount(0, {
        timeout: 30_000,
      });
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      test.info().annotations.push(
        ...serious.map((v) => ({
          type: `a11y ${v.impact}`,
          description: `${v.id}: ${v.help} (${v.nodes.length}x) ${v.nodes[0]?.target}`,
        })),
      );
      expect(serious.map((v) => v.id)).toEqual([]);
    });

    test('sem rolagem horizontal e com um único h1', async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('main')).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(1);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    });
  });
}

test('login só com teclado', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('textbox', { name: 'E-mail' }).focus();
  await page.keyboard.type('rebeca.mendes@aluno.desafiox.local');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('textbox', { name: /^Senha/ })).toBeFocused();
  await page.keyboard.type(process.env.E2E_PASSWORD ?? '');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/academico/, { timeout: 60_000 });
});

test.describe('Falha da API', () => {
  test.use({ storageState: statePath('liderCompleta') });

  test('quando a API cai, a tela explica e oferece tentar de novo', async ({ page }) => {
    await page.route('**/api/me/dashboard', (route) => route.fulfill({ status: 503, body: '{}' }));
    await page.goto('/academico');
    await expect(page.getByText(/não foi possível|erro|tente novamente/i).first()).toBeVisible({
      timeout: 30_000,
    });
    await page.unroute('**/api/me/dashboard');
    const retry = page.getByRole('button', { name: /tentar (de )?novo|recarregar/i });
    await expect(retry).toBeVisible();
    await retry.click();
    await expect(page.getByRole('region', { name: 'Situação da equipe' })).toBeVisible();
  });
});
