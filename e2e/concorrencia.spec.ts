import type { Browser, Page } from '@playwright/test';
import { test, expect, loginViaUi, openAs, currentUserEmail } from './fixtures';

// Várias pessoas ao mesmo tempo. Cada usuário é um contexto de navegador isolado (cookies próprios).

// Alunos de Administração com equipe na edição vigente (Anexo A), só para login simultâneo.
const ALUNOS = [
  'ana.gomes',
  'enzo.nunes',
  'heitor.goncalves',
  'igor.carvalho',
  'kaique.pinto',
  'pedro.goncalves',
  'samuel.teixeira',
  'caio.nascimento',
  'enzo.gomes',
  'helena.fernandes',
  'julia.almeida',
  'pedro.ramos',
  'rebeca.santana',
  'ana.moura2',
  'helena.pereira',
].map((u) => `${u}@aluno.desafiox.local`);

const SIMULTANEOS = Number(process.env.E2E_USUARIOS_SIMULTANEOS ?? 15);
// Meta de usabilidade: entrar em até 10 s mesmo com a turma toda chegando junto.
const LIMITE_LOGIN_MS = Number(process.env.E2E_LIMITE_LOGIN_MS ?? 10_000);

async function newUser(browser: Browser, baseURL?: string): Promise<Page> {
  const context = await browser.newContext({ baseURL, locale: 'pt-BR' });
  return context.newPage();
}

test.describe('Uso simultâneo', () => {
  test.describe.configure({ timeout: 240_000 });

  test(`${SIMULTANEOS} alunos entram ao mesmo tempo, cada um na própria conta`, async ({
    browser,
    baseURL,
  }) => {
    const emails = ALUNOS.slice(0, SIMULTANEOS);
    const pages = await Promise.all(emails.map(() => newUser(browser, baseURL)));
    const results = await Promise.all(
      pages.map(async (page, i) => {
        const start = Date.now();
        try {
          await loginViaUi(page, emails[i], 'academic');
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
          return { email: emails[i], ms: Date.now() - start, me: await currentUserEmail(page) };
        } catch (error) {
          return {
            email: emails[i],
            ms: Date.now() - start,
            me: undefined,
            error: String(error).slice(0, 200),
          };
        }
      }),
    );
    const times = results.map((r) => r.ms).sort((a, b) => a - b);
    test.info().annotations.push(
      {
        type: 'login simultâneo (ms)',
        description: `min ${times[0]} · mediana ${times[times.length >> 1]} · máx ${times.at(-1)}`,
      },
      ...results
        .filter((r) => 'error' in r)
        .map((r) => ({
          type: 'falhou',
          description: `${r.email}: ${(r as { error: string }).error}`,
        })),
    );
    await Promise.all(pages.map((p) => p.context().close()));

    for (const r of results)
      expect(r.me, `sessão trocada ou perdida para ${r.email}`).toBe(r.email);
    expect(times.at(-1)!, `o login mais lento levou ${times.at(-1)} ms`).toBeLessThanOrEqual(
      LIMITE_LOGIN_MS,
    );
  });

  test('perfis diferentes navegando juntos não veem dados uns dos outros', async ({
    browser,
    baseURL,
  }) => {
    const plan = [
      ['liderCompleta', '/academico/equipe', 'Araguaia 6'],
      ['liderIncompleta', '/academico/equipe', 'Buriti 180'],
      ['profJulia', '/professor', 'Avaliar entrega'],
      ['admin', '/admin/equipes', 'Equipes da edição'],
      ['avaliadorVigente', '/avaliador', 'Avaliação final'],
    ] as const;
    const pages = await Promise.all(plan.map(([key]) => openAs(browser, key, baseURL)));
    await Promise.all(
      pages.map(async (page, i) => {
        const [, path, expected] = plan[i];
        for (let round = 0; round < 3; round++) {
          await page.goto(path);
          await expect(page.getByRole('main')).toContainText(expected);
        }
      }),
    );
    // Os dois líderes nunca podem enxergar a equipe do outro.
    await expect(pages[0].getByRole('main')).not.toContainText('Buriti 180');
    await expect(pages[1].getByRole('main')).not.toContainText('Araguaia 6');
    await Promise.all(pages.map((p) => p.context().close()));
  });

  test('mesma conta em dois navegadores: sair num não quebra o outro', async ({
    browser,
    baseURL,
  }) => {
    const email = 'helena.barbosa@aluno.desafiox.local';
    const [a, b] = await Promise.all([newUser(browser, baseURL), newUser(browser, baseURL)]);
    await loginViaUi(a, email, 'academic');
    await loginViaUi(b, email, 'academic');
    await a.getByRole('button', { name: /^Sair da conta de/ }).click();
    await a.getByRole('dialog').getByRole('button', { name: 'Sair', exact: true }).click();
    await expect(a).toHaveURL(/\/login|\/$/);
    await b.goto('/academico/equipe');
    // Sessões são por dispositivo: o outro navegador segue logado e funcionando.
    await expect(b.getByRole('heading', { name: 'Minha equipe' })).toBeVisible();
    await Promise.all([a.context().close(), b.context().close()]);
  });

  test('dois professores salvando rascunho da mesma entrega ao mesmo tempo', async ({
    browser,
    baseURL,
  }) => {
    const [p1, p2] = await Promise.all([
      openAs(browser, 'profJulia', baseURL),
      openAs(browser, 'profJulia', baseURL),
    ]);
    await p1.goto('/professor');
    const href = await p1
      .getByRole('link', { name: /^Avaliar entrega/ })
      .first()
      .getAttribute('href');
    test.skip(!href, 'sem entrega para avaliar');
    await Promise.all([p1.goto(href!), p2.goto(href!)]);
    if (!(await p1.getByRole('button', { name: 'Salvar rascunho' }).isVisible()))
      test.skip(true, 'avaliação já publicada');

    const fill = async (page: Page, value: string) => {
      const rows = page.getByRole('textbox', { name: /^Nota:/ });
      await rows.first().waitFor();
      for (let i = 0; i < (await rows.count()); i++) await rows.nth(i).fill(value);
    };
    await Promise.all([fill(p1, '3'), fill(p2, '9')]);
    const saves = await Promise.all(
      [p1, p2].map(async (page) => {
        const res = page.waitForResponse(
          (r) => r.request().method() === 'PUT' && r.url().includes('/evaluation'),
        );
        await page.getByRole('button', { name: 'Salvar rascunho' }).click();
        return (await res).status();
      }),
    );
    test.info().annotations.push({ type: 'status dos PUTs', description: saves.join(', ') });
    expect(
      saves.every((s) => s < 500),
      'nenhum salvamento pode dar erro de servidor',
    ).toBe(true);

    // Quem recarrega vê um estado coerente: todas as notas iguais (de um salvamento só, não misturadas).
    await p1.reload();
    const rows = p1.getByRole('textbox', { name: /^Nota:/ });
    await rows.first().waitFor();
    const values = await Promise.all((await rows.all()).map((r) => r.inputValue()));
    expect(new Set(values).size, `notas misturadas: ${values.join(', ')}`).toBe(1);
    await Promise.all([p1.context().close(), p2.context().close()]);
  });

  test('dois admins atendendo o mesmo chamado ao mesmo tempo', async ({ browser, baseURL }) => {
    const [a, b] = await Promise.all([
      openAs(browser, 'admin', baseURL),
      openAs(browser, 'coordenacao', baseURL),
    ]);
    await a.goto('/admin/chamados');
    const btn = a.getByRole('button', { name: /^Atender / }).nth(3);
    const title = (await btn.getAttribute('aria-label'))!.replace(/^Atender /, '');
    await b.goto('/admin/chamados');
    await b.getByRole('searchbox', { name: 'Buscar' }).fill(title);
    await Promise.all([
      btn.click(),
      b
        .getByRole('button', { name: `Atender ${title}` })
        .first()
        .click(),
    ]);

    const answer = async (page: Page, text: string) => {
      const d = page.getByRole('dialog', { name: title });
      await d.getByRole('combobox', { name: 'Situação' }).selectOption({ label: 'Em atendimento' });
      await d.getByRole('textbox', { name: 'Resposta ao solicitante' }).fill(text);
      const res = page.waitForResponse(
        (r) => r.url().includes('/api/admin/support/tickets/') && r.request().method() !== 'GET',
      );
      await d.getByRole('button', { name: 'Salvar atendimento' }).click();
      return (await res).status();
    };
    const statuses = await Promise.all([
      answer(a, 'Resposta do admin (e2e)'),
      answer(b, 'Resposta da coordenação (e2e)'),
    ]);
    test.info().annotations.push({ type: 'status', description: statuses.join(', ') });
    expect(statuses.every((s) => s < 500)).toBe(true);
    // Um dos dois sobrescreve o outro sem aviso? Registra para análise (sem trava otimista hoje).
    const both = statuses.every((s) => s < 300);
    test.info().annotations.push({
      type: 'última escrita vence',
      description: both
        ? 'os dois salvamentos foram aceitos; um sobrescreveu o outro sem aviso'
        : 'um salvamento foi recusado',
    });
    await Promise.all([a.context().close(), b.context().close()]);
  });

  test('líder envia entrega em duas abas ao mesmo tempo: versões não se repetem', async ({
    browser,
    baseURL,
  }) => {
    const [a, b] = await Promise.all([
      openAs(browser, 'liderCompleta', baseURL),
      openAs(browser, 'liderCompleta', baseURL),
    ]);
    await a.goto('/academico/projeto');
    await expect(a.getByRole('listitem', { name: 'Protótipo' })).toBeVisible();
    const link = a.getByRole('link', { name: /^(Enviar|Atualizar) entrega: Protótipo/ });
    test.skip((await link.count()) === 0, 'Protótipo fechado');
    const href = (await link.getAttribute('href'))!;
    await Promise.all([a.goto(href), b.goto(href)]);
    const fill = async (page: Page, tag: string) => {
      await page
        .getByRole('textbox', { name: 'Repositório' })
        .fill(`https://github.com/desafiox/${tag}`);
      for (const q of ['Forças', 'Fraquezas', 'Oportunidades', 'Ameaças'])
        await page.getByRole('textbox', { name: `${q} — item 1` }).fill(`${q} ${tag}`);
    };
    await Promise.all([fill(a, 'aba-a'), fill(b, 'aba-b')]);
    const statuses = await Promise.all(
      [a, b].map(async (page) => {
        const res = page.waitForResponse(
          (r) => r.request().method() === 'POST' && r.url().includes('/versions'),
        );
        await page.getByRole('button', { name: 'Enviar nova versão' }).click();
        return (await res).status();
      }),
    );
    expect(statuses.every((s) => s < 500)).toBe(true);
    await a.goto('/academico/projeto');
    await a.getByRole('button', { name: 'Ver detalhes: Protótipo' }).click();
    const text = await a.getByRole('dialog').innerText();
    const versions = [...text.matchAll(/Versão (\d+)/g)].map((m) => m[1]);
    expect(new Set(versions).size, `versões repetidas: ${versions.join(', ')}`).toBe(
      versions.length,
    );
    await Promise.all([a.context().close(), b.context().close()]);
  });
});
