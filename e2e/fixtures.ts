import { test as base, expect, type Browser, type Page } from '@playwright/test';

/** Contas da carga `seed_homologacao` (ACESSOS_TEST_FRONTEND.md). Todas usam a mesma senha. */
export const ACCOUNTS = {
  admin: { email: 'admin@desafiox.local', kind: 'admin', home: '/admin' },
  coordenacao: { email: 'coordenacao@desafiox.local', kind: 'admin', home: '/admin' },
  profJulia: {
    email: 'julia.carvalho@professor.desafiox.local',
    kind: 'academic',
    home: '/professor',
  },
  profJoao: { email: 'joao.dias@professor.desafiox.local', kind: 'academic', home: '/professor' },
  avaliadorVigente: {
    email: 'bruno.araujo@palmas.to.gov.br',
    kind: 'external',
    home: '/avaliador',
  },
  liderCompleta: {
    email: 'vinicius.nunes@aluno.desafiox.local',
    kind: 'academic',
    home: '/academico',
  },
  integrante: {
    email: 'nicole.goncalves2@aluno.desafiox.local',
    kind: 'academic',
    home: '/academico',
  },
  liderIncompleta: {
    email: 'miguel.martins@aluno.desafiox.local',
    kind: 'academic',
    home: '/academico',
  },
  desclassificada: {
    email: 'yasmin.fernandes@aluno.desafiox.local',
    kind: 'academic',
    home: '/academico',
  },
  prorrogacao: { email: 'caio.ramos@aluno.desafiox.local', kind: 'academic', home: '/academico' },
  liderancaPendente: {
    email: 'daniel.freitas@aluno.desafiox.local',
    kind: 'academic',
    home: '/academico',
  },
  convitePendente: {
    email: 'eduarda.fernandes@aluno.desafiox.local',
    kind: 'academic',
    home: '/academico',
  },
  pedidoPendente: {
    email: 'gabriela.silva@aluno.desafiox.local',
    kind: 'academic',
    home: '/academico',
  },
  semEquipe: { email: 'rebeca.mendes@aluno.desafiox.local', kind: 'academic', home: '/academico' },
  premiado: { email: 'igor.ribeiro@aluno.desafiox.local', kind: 'academic', home: '/academico' },
} as const;

/** Avaliador só das edições encerradas: o back recusa o login dele (não há sessão para guardar). */
export const AVALIADOR_SO_ENCERRADAS = 'felipe.goncalves@energisa.com.br';

export type AccountKey = keyof typeof ACCOUNTS;

export const statePath = (key: AccountKey) => `e2e/.auth/${key}.json`;

export function password(): string {
  const value = process.env.E2E_PASSWORD;
  if (!value) throw new Error('Defina E2E_PASSWORD com a senha das contas de teste.');
  return value;
}

/** Faz login pela tela, como a pessoa faria, e espera a home do perfil. */
export async function loginViaUi(
  page: Page,
  email: string,
  kind: 'admin' | 'academic' | 'external',
) {
  await page.goto(kind === 'admin' ? '/admin/login' : '/login');
  if (kind === 'external') await page.getByRole('button', { name: 'Avaliador externo' }).click();
  await page.getByRole('textbox', { name: 'E-mail' }).fill(email);
  await page.getByRole('textbox', { name: /^Senha/ }).fill(password());
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  // Ou a tela sai do login, ou mostra o motivo da recusa: falha logo com a mensagem que a pessoa veria.
  const refusal = page.locator('main [role="alert"]');
  const deadline = Date.now() + 60_000;
  while (/^\/(admin\/)?login/.test(new URL(page.url()).pathname)) {
    if (await refusal.isVisible()) throw new Error(`Login recusado: ${await refusal.innerText()}`);
    if (Date.now() > deadline) throw new Error('A tela de login não respondeu em 60 s.');
    await page.waitForTimeout(250);
  }
}

/** Abre uma página já autenticada numa sessão separada (outro "usuário" ao mesmo tempo). */
export async function openAs(browser: Browser, key: AccountKey, baseURL: string | undefined) {
  const context = await browser.newContext({
    storageState: statePath(key),
    baseURL,
    locale: 'pt-BR',
  });
  return context.newPage();
}

/** Lê /api/auth/me com a sessão da página (só para conferir o efeito de um passo). */
export async function currentUserEmail(page: Page): Promise<string | undefined> {
  const response = await page.request.get('/api/auth/me');
  if (!response.ok()) return undefined;
  const body = await response.json();
  return body.email ?? body.user?.email;
}

/** Coleta erros de console e respostas 5xx da API durante o teste. */
export const test = base.extend<{ problems: string[] }>({
  problems: async ({ page }, use) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
    page.on('response', (response) => {
      if (response.url().includes('/api/') && response.status() >= 500)
        problems.push(`${response.status()} ${response.request().method()} ${response.url()}`);
    });
    await use(problems);
  },
});

export { expect };
