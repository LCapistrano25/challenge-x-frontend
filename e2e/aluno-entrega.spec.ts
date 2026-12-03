import type { Page } from '@playwright/test';
import { test, expect, statePath } from './fixtures';

// Roteiro #276. O Protótipo fica aberto até D+10 da carga do banco.

const pdf = (name = 'relatorio.pdf') => ({
  name,
  mimeType: 'application/pdf',
  buffer: Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n'),
});

test.describe('Entrega do Protótipo pelo líder', () => {
  test.describe.configure({ mode: 'serial' });
  test.use({ storageState: statePath('liderCompleta') });

  async function openDelivery(page: Page) {
    await page.goto('/academico/projeto');
    await expect(page.getByRole('listitem', { name: 'Protótipo' })).toBeVisible(); // count() não espera
    const link = page.getByRole('link', { name: /^(Enviar|Atualizar) entrega: Protótipo/ });
    if ((await link.count()) === 0)
      test.skip(true, 'Protótipo fechado (passou D+10): peça para recarregar o banco.');
    await link.click();
    await expect(page.getByRole('heading', { name: 'Material da entrega' })).toBeVisible();
  }

  test('URL inválida é barrada antes de enviar', async ({ page }) => {
    await openDelivery(page);
    let posted = false;
    page.on(
      'request',
      (r) => r.method() === 'POST' && r.url().includes('/versions') && (posted = true),
    );
    await page.getByRole('textbox', { name: 'Repositório' }).fill('meu-repo');
    await page.getByRole('button', { name: 'Enviar nova versão' }).click();
    await expect(page.getByText(/https:\/\//).first()).toBeVisible();
    expect(posted).toBe(false);
  });

  test('arquivo que não é PDF é recusado com mensagem', async ({ page }) => {
    await openDelivery(page);
    await page
      .locator('input[type="file"]')
      .first()
      .setInputFiles({
        name: 'virus.exe',
        mimeType: 'application/octet-stream',
        buffer: Buffer.from('MZ'),
      });
    await expect(
      page
        .getByText(/PDF/i)
        .filter({ hasText: /apenas|somente|formato|tipo|aceit/i })
        .first(),
    ).toBeVisible();
  });

  test('arquivo acima de 10 MB é recusado com mensagem', async ({ page }) => {
    await openDelivery(page);
    await page
      .locator('input[type="file"]')
      .first()
      .setInputFiles({
        name: 'grande.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.alloc(11 * 1024 * 1024, 0x20),
      });
    await expect(
      page
        .getByText(/10 MB/)
        .filter({ hasText: /maior|excede|limite|até/i })
        .first(),
    ).toBeVisible();
  });

  test('envio completo gera nova versão, comprovante e entra no histórico', async ({
    page,
    problems,
  }) => {
    await page.goto('/academico/projeto');
    const card = page.getByRole('listitem', { name: 'Protótipo' });
    const before = Number(
      (await card.getByText(/Versão \d+/).innerText()).match(/Versão (\d+)/)?.[1] ?? 0,
    );

    await openDelivery(page);
    await page
      .getByRole('textbox', { name: 'Repositório' })
      .fill('https://github.com/desafiox/e2e-teste');
    for (const q of ['Forças', 'Fraquezas', 'Oportunidades', 'Ameaças'])
      await page.getByRole('textbox', { name: `${q} — item 1` }).fill(`${q} do teste e2e`);
    await page.locator('input[type="file"]').first().setInputFiles(pdf());
    await page
      .getByRole('textbox', { name: 'Observação (opcional)' })
      .fill('Versão enviada pelo teste de interface.');

    const post = page.waitForResponse(
      (r) => r.request().method() === 'POST' && r.url().includes('/versions'),
    );
    await page.getByRole('button', { name: 'Enviar nova versão' }).click();
    expect((await post).status()).toBeLessThan(300);
    await expect(page).toHaveURL(/\/entrega\/confirmacao/);
    await expect(page.getByText(/comprovante/i).first()).toBeVisible();

    await page.goto('/academico/projeto');
    await expect(card.getByText(`Versão ${before + 1}`)).toBeVisible();
    await card.getByRole('button', { name: 'Ver detalhes: Protótipo' }).click();
    await expect(
      page
        .getByRole('dialog')
        .or(page.getByRole('main'))
        .getByText(/relatorio\.pdf/),
    ).toBeVisible();
    expect(problems).toEqual([]);
  });

  test('clique duplo em enviar não cria duas versões', async ({ page }) => {
    await page.goto('/academico/projeto');
    const card = page.getByRole('listitem', { name: 'Protótipo' });
    const before = Number(
      (await card.getByText(/Versão \d+/).innerText()).match(/Versão (\d+)/)?.[1] ?? 0,
    );
    await openDelivery(page);
    await page
      .getByRole('textbox', { name: 'Repositório' })
      .fill('https://github.com/desafiox/e2e-duplo');
    for (const q of ['Forças', 'Fraquezas', 'Oportunidades', 'Ameaças'])
      await page.getByRole('textbox', { name: `${q} — item 1` }).fill(`${q} duplo`);
    let posts = 0;
    page.on('request', (r) => r.method() === 'POST' && r.url().includes('/versions') && posts++);
    await page.getByRole('button', { name: 'Enviar nova versão' }).dblclick();
    await expect(page).toHaveURL(/\/entrega\/confirmacao/);
    expect(posts).toBe(1);
    await page.goto('/academico/projeto');
    await expect(card.getByText(`Versão ${before + 1}`)).toBeVisible();
  });
});

test.describe('Notas e numeração das etapas', () => {
  test.use({ storageState: statePath('liderCompleta') });

  test('a mesma etapa tem o mesmo número em todas as telas', async ({ page }) => {
    await page.goto('/academico/notas');
    const notas = page
      .getByRole('region', { name: 'Notas por etapa' })
      .getByRole('listitem')
      .filter({ hasText: 'Protótipo' });
    const naNota = (await notas.innerText()).match(/Etapa (\d+)/)?.[1];
    await page.goto('/academico/projeto/entrega?etapa=13');
    const naEntrega = (await page.getByText(/Etapa \d+ de \d+/).innerText()).match(
      /Etapa (\d+)/,
    )?.[1];
    expect(
      naEntrega,
      `Protótipo é "Etapa ${naNota}" em Notas e "Etapa ${naEntrega}" na entrega`,
    ).toBe(naNota);
  });

  test('notas mostram situação por etapa e explicam quando falta avaliação', async ({ page }) => {
    await page.goto('/academico/notas');
    const etapas = page.getByRole('region', { name: 'Notas por etapa' }).getByRole('listitem');
    await expect(etapas).toHaveCount(3);
    await expect(etapas.filter({ hasText: 'Pendente' }).first()).toContainText(/avaliaç/);
  });
});

test.describe('Integrante não líder', () => {
  test.use({ storageState: statePath('integrante') });

  test('não vê botão de entrega e não consegue entrar na tela pela URL', async ({ page }) => {
    await page.goto('/academico/projeto');
    await expect(page.getByRole('region', { name: 'Entregas por etapa' })).toBeVisible();
    await expect(page.getByRole('link', { name: /^(Enviar|Atualizar) entrega/ })).toHaveCount(0);
    await page.goto('/academico/projeto/entrega?etapa=13');
    await expect(page.getByRole('button', { name: 'Enviar nova versão' })).toHaveCount(0);
  });
});

test.describe('Prorrogação de prazo', () => {
  test.use({ storageState: statePath('prorrogacao') });

  test('aluno com prorrogação vê o prazo estendido na Ideação', async ({ page }) => {
    await page.goto('/academico/projeto');
    const ideacao = page.getByRole('listitem', { name: 'Ideação' });
    await expect(ideacao).toBeVisible();
    await expect(ideacao).toContainText(/prorrog|01\/12/i);
  });
});
