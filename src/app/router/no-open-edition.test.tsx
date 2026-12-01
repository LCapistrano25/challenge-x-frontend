import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { http as mswHttp, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { AuthProvider } from '@/features/auth';
import { buildStudentDashboard } from '@/mocks/fixtures/academic-home';
import { server } from '@/mocks/server';
import { http } from '@/shared/lib/http';
import { routes } from './routes';

function renderAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

const noPublishedEdition = () =>
  mswHttp.get('*/api/public/editions/current', () =>
    HttpResponse.json({ error: { code: 'not_found', message: 'x' } }, { status: 404 }),
  );

describe('sem edição publicada', () => {
  it('a home pública avisa que não há edição aberta, sem falar em erro', async () => {
    server.use(noPublishedEdition());
    renderAt('/');

    expect(await screen.findByText('Nenhuma edição aberta no momento')).toBeInTheDocument();
    expect(screen.queryByText(/Não foi possível carregar/)).not.toBeInTheDocument();
  });

  it.each(['/academico', '/academico/equipe', '/academico/projeto', '/academico/notas'])(
    '%s não convida o aluno a criar equipe',
    async (path) => {
      server.use(
        noPublishedEdition(),
        mswHttp.get('*/api/me/dashboard', () =>
          HttpResponse.json({
            ...buildStudentDashboard(),
            edition: null,
            team: null,
            project: null,
            stages: [],
          }),
        ),
      );
      await http.post('/api/auth/sessions/password', {
        email: 'participante@exemplo.com',
        password: '123456',
      });
      renderAt(path);

      expect(await screen.findByText('Nenhuma edição aberta no momento')).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Encontrar equipe' })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Criar minha equipe' })).not.toBeInTheDocument();
    },
  );
});
