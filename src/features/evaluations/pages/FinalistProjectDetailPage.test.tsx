import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { http as mswHttp, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { routes } from '@/app/router/routes';
import { AuthProvider } from '@/features/auth';
import { server } from '@/mocks/server';
import { http } from '@/shared/lib/http';

async function renderEvaluator(path: string) {
  await http.post('/api/auth/sessions/password', {
    email: 'avaliador@exemplo.com',
    password: '123456',
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe('Detalhe do projeto finalista', () => {
  it('mostra o projeto, o formulário e a situação da avaliação', async () => {
    await renderEvaluator('/avaliador/projetos/40');

    expect(
      // 1º teste do arquivo: a rota lazy ainda está sendo importada.
      await screen.findByRole('heading', { name: 'Inclusão Digital no Campo' }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByText('ODS 10')).toBeInTheDocument();
    expect(screen.getByText('Gabriel Gomes')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Informações acadêmicas' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Avaliação da Apresentação Final' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Não iniciada')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Avaliar projeto' })).toHaveAttribute(
      'href',
      '/avaliador/projetos/40/avaliar',
    );
  });

  it('projeto fora da abrangência (404) mostra estado vazio', async () => {
    await renderEvaluator('/avaliador/projetos/999');
    expect(await screen.findByText('Projeto não encontrado')).toBeInTheDocument();
  });

  it('mostra erro de carregamento', async () => {
    server.use(
      mswHttp.get('*/api/evaluator/finalists/:projectId/final-evaluation', () =>
        HttpResponse.json(null, { status: 500 }),
      ),
    );
    await renderEvaluator('/avaliador/projetos/40');
    expect(await screen.findByText('Não foi possível carregar o projeto.')).toBeInTheDocument();
  });
});
