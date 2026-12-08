import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, vi } from 'vitest';
import { http as mswHttp, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { routes } from '@/app/router/routes';
import { AuthProvider } from '@/features/auth';
import { publicProjects } from '@/mocks/fixtures/academic-home';
import { server } from '@/mocks/server';
import { http } from '@/shared/lib/http';
import { stubMatchMedia } from '@/test/match-media';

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

const FINALISTS = '*/api/evaluator/finalists';

describe('Minhas avaliações', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('resume e lista as avaliações finais', async () => {
    await renderEvaluator('/avaliador/avaliacoes');

    // 1º teste do arquivo: a rota lazy ainda está sendo importada.
    const summary = within(
      await screen.findByRole('list', { name: 'Resumo das avaliações' }, { timeout: 5000 }),
    );
    expect(summary.getByText('1 avaliação enviada')).toBeInTheDocument();
    expect(summary.getByText('2 projetos pendentes')).toBeInTheDocument();

    // Só as avaliações enviadas entram no histórico.
    // Em telas maiores (jsdom não tem matchMedia → desktop) o histórico é uma tabela.
    const table = within(screen.getByRole('table', { name: 'Avaliações enviadas' }));
    expect(table.getAllByRole('row')).toHaveLength(2);
    expect(table.getByText('Transparência Já').closest('td')).toBeInTheDocument();
    expect(table.getByRole('link', { name: 'Ver avaliação: Transparência Já' })).toHaveAttribute(
      'href',
      '/avaliador/projetos/42/avaliar',
    );
    expect(screen.getByRole('link', { name: 'Ir aos projetos finalistas' })).toHaveAttribute(
      'href',
      '/avaliador',
    );
  });

  it('no celular, lista as avaliações como cards (sem tabela)', async () => {
    stubMatchMedia(true);
    await renderEvaluator('/avaliador/avaliacoes');

    // No celular a tabela dá lugar a uma lista de cards legíveis.
    const list = within(
      await screen.findByRole('list', { name: 'Avaliações enviadas' }, { timeout: 5000 }),
    );
    expect(list.getByText('Transparência Já')).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Avaliações enviadas' })).not.toBeInTheDocument();
    expect(list.getByRole('link', { name: 'Ver avaliação: Transparência Já' })).toHaveAttribute(
      'href',
      '/avaliador/projetos/42/avaliar',
    );
  });

  it('no celular, a busca sem resultado mostra o aviso e esconde a lista', async () => {
    stubMatchMedia(true);
    const user = userEvent.setup({ delay: null });
    await renderEvaluator('/avaliador/avaliacoes');
    await screen.findByRole('list', { name: 'Avaliações enviadas' }, { timeout: 5000 });

    await user.type(screen.getByLabelText('Buscar avaliação'), 'inexistente');
    expect(screen.getByText('Nenhuma avaliação encontrada para a busca.')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Avaliações enviadas' })).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('sem avaliações enviadas mostra o histórico vazio', async () => {
    server.use(
      mswHttp.get(FINALISTS, () =>
        HttpResponse.json({
          count: 1,
          next: null,
          previous: null,
          results: [
            {
              project: publicProjects[0],
              team: { id: 1, name: 'Equipe Aurora', code: 'DXA7K2' },
              my_evaluation_status: 'PENDING',
            },
          ],
        }),
      ),
    );
    await renderEvaluator('/avaliador/avaliacoes');
    expect(
      await screen.findByText('Nenhuma avaliação enviada ainda', {}, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByText('1 projeto pendente')).toBeInTheDocument();
  });

  it('sem projetos mostra estado vazio', async () => {
    server.use(
      mswHttp.get(FINALISTS, () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    await renderEvaluator('/avaliador/avaliacoes');
    expect(await screen.findByText('Nenhum projeto para avaliar')).toBeInTheDocument();
  });

  it('mostra erro de carregamento', async () => {
    server.use(mswHttp.get(FINALISTS, () => HttpResponse.json(null, { status: 500 })));
    await renderEvaluator('/avaliador/avaliacoes');
    expect(
      await screen.findByText('Não foi possível carregar suas avaliações.'),
    ).toBeInTheDocument();
  });
});
