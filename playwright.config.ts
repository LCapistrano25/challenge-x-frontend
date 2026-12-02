import { defineConfig, devices } from '@playwright/test';

/**
 * Testes de interface contra o ambiente integrado (front + back reais).
 * E2E_BASE_URL aponta o ambiente (padrão: homologação) e E2E_PASSWORD traz a senha das contas da carga.
 * O banco é compartilhado: os specs que alteram dados rodam em série e usam contas próprias.
 */
export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 4,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'https://3-133-196-50.sslip.io',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    navigationTimeout: 45_000,
    actionTimeout: 20_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['setup'],
      testIgnore: /auth\.setup\.ts/,
    },
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'] },
      dependencies: ['setup'],
      testMatch: /(publico|usabilidade)\.spec\.ts/,
    },
  ],
});
