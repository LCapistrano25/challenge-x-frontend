import { test as setup, expect } from '@playwright/test';
import { ACCOUNTS, loginViaUi, statePath, type AccountKey } from './fixtures';

// Cada conta entra pela tela uma vez e a sessão é reaproveitada pelos specs.
// A sessão expira após 30 min sem uso: o setup roda no início de cada execução (dependência dos projetos).
for (const key of Object.keys(ACCOUNTS) as AccountKey[]) {
  const account = ACCOUNTS[key];
  setup(`login pela tela: ${key}`, async ({ page }) => {
    await loginViaUi(page, account.email, account.kind);
    await expect(page).toHaveURL(new RegExp(`${account.home}(/|$)`));
    await page.context().storageState({ path: statePath(key) });
  });
}
