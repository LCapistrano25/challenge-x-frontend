import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { http as mswHttp, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { server } from '@/mocks/server';
import { http } from '@/shared/lib/http';
import { StudentScoresPage } from './StudentScoresPage';

async function renderPage() {
  await http.post('/api/auth/sessions/password', {
    email: 'integrante.projeto@exemplo.com',
    password: '123456',
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/academico/notas']}>
        <StudentScoresPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('StudentScoresPage — parecer final, bordas', () => {
  it.each([403, 500])(
    'parecer recusado ou fora do ar (%i): as notas continuam e a seção não aparece',
    async (status) => {
      server.use(
        mswHttp.get('*/api/projects/:projectId/final-feedback', () =>
          HttpResponse.json({ error: { code: 'x', message: 'x', details: null } }, { status }),
        ),
      );
      await renderPage();

      await screen.findByRole('heading', { name: 'Pesquisa e diagnóstico' });
      expect(screen.queryByText('Parecer final da banca')).not.toBeInTheDocument();
    },
  );

  it('vários pareceres aparecem sem nome e sem rótulo que identifique o avaliador', async () => {
    server.use(
      mswHttp.get('*/api/projects/:projectId/final-feedback', () =>
        HttpResponse.json([
          {
            comment: 'Primeiro parecer.',
            finalized_at: '2026-10-22T16:00:00Z',
            reviewer_name: null,
          },
          {
            comment: 'Segundo parecer.',
            finalized_at: '2026-10-23T16:00:00Z',
            reviewer_name: null,
          },
        ]),
      ),
    );
    await renderPage();

    const section = await screen.findByRole('region', { name: 'Parecer final da banca' });
    expect(within(section).getByText('Primeiro parecer.')).toBeInTheDocument();
    expect(within(section).getByText('Segundo parecer.')).toBeInTheDocument();
    expect(section.textContent).toBe('Parecer final da bancaPrimeiro parecer.Segundo parecer.');
  });
});
