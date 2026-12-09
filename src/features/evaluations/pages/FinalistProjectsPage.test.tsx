import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, vi } from 'vitest';
import { http as mswHttp, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { routes } from '@/app/router/routes';
import { AuthProvider } from '@/features/auth';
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

describe('Projetos finalistas (avaliador externo)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lista os finalistas com a situação da avaliação', async () => {
    await renderEvaluator('/avaliador');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Projetos finalistas' }),
    ).toBeInTheDocument();

    // 1º teste do arquivo: a rota lazy ainda está sendo importada.
    const table = within(
      await screen.findByRole('table', { name: 'Projetos finalistas' }, { timeout: 5000 }),
    );
    expect(table.getAllByRole('row')).toHaveLength(4);
    expect(table.getAllByText('Pendente')).toHaveLength(2);
    expect(table.getByText('Enviada')).toBeInTheDocument();
    expect(table.getByText('Equipe Aurora')).toBeInTheDocument();
    expect(table.getByRole('link', { name: 'Inclusão Digital no Campo' })).toHaveAttribute(
      'href',
      '/avaliador/projetos/40',
    );
    expect(table.getByRole('link', { name: 'Avaliar: Inclusão Digital no Campo' })).toHaveAttribute(
      'href',
      '/avaliador/projetos/40/avaliar',
    );
    expect(
      table.getByRole('link', { name: 'Ver avaliação: Transparência Já' }),
    ).toBeInTheDocument();

    const counters = within(screen.getByRole('list', { name: 'Resumo' }));
    expect(counters.getByText('3 atribuídos')).toBeInTheDocument();
    expect(counters.getByText('2 pendentes')).toBeInTheDocument();
    expect(counters.getByText('1 enviadas')).toBeInTheDocument();
  });

  it('no celular, lista os finalistas como cards (sem tabela)', async () => {
    stubMatchMedia(true);
    await renderEvaluator('/avaliador');

    const list = within(
      await screen.findByRole('list', { name: 'Projetos finalistas' }, { timeout: 5000 }),
    );
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(list.getAllByRole('listitem')).toHaveLength(3);
    expect(list.getByText('Equipe Aurora')).toBeInTheDocument();
    expect(list.getAllByText('Pendente')).toHaveLength(2);
    expect(list.getByRole('link', { name: 'Inclusão Digital no Campo' })).toHaveAttribute(
      'href',
      '/avaliador/projetos/40',
    );
    expect(list.getByRole('link', { name: 'Avaliar: Inclusão Digital no Campo' })).toHaveAttribute(
      'href',
      '/avaliador/projetos/40/avaliar',
    );
    expect(list.getByRole('link', { name: 'Ver avaliação: Transparência Já' })).toBeInTheDocument();
  });

  it('no celular, mantém pendentes primeiro, filtros e o estado vazio da busca', async () => {
    stubMatchMedia(true);
    const user = userEvent.setup({ delay: null });
    await renderEvaluator('/avaliador');

    const list = await screen.findByRole(
      'list',
      { name: 'Projetos finalistas' },
      { timeout: 5000 },
    );
    const statuses = within(list)
      .getAllByRole('listitem')
      .map((item) => within(item).getByText(/^(Pendente|Enviada)$/).textContent);
    expect(statuses).toEqual(['Pendente', 'Pendente', 'Enviada']);

    await user.selectOptions(screen.getByLabelText('Status da avaliação'), 'Enviada');
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);

    await user.selectOptions(screen.getByLabelText('Status da avaliação'), 'Todos os status');
    await user.type(screen.getByLabelText('Buscar projeto ou equipe'), 'inexistente');
    expect(await screen.findByText('Nenhum projeto encontrado')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Projetos finalistas' })).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('troca a lista pela tabela quando a tela deixa de ser de celular', async () => {
    const media = stubMatchMedia(true);
    await renderEvaluator('/avaliador');
    await screen.findByRole('list', { name: 'Projetos finalistas' }, { timeout: 5000 });

    act(() => media.change(false));
    expect(screen.getByRole('table', { name: 'Projetos finalistas' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Projetos finalistas' })).not.toBeInTheDocument();
  });

  it('no celular, sem finalistas mostra o mesmo estado vazio', async () => {
    stubMatchMedia(true);
    server.use(
      mswHttp.get(FINALISTS, () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    await renderEvaluator('/avaliador');
    expect(
      await screen.findByText('Nenhum projeto finalista', {}, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Projetos finalistas' })).not.toBeInTheDocument();
  });

  it('filtra por status e pela busca', async () => {
    const user = userEvent.setup({ delay: null });
    await renderEvaluator('/avaliador');
    await screen.findByRole('table', { name: 'Projetos finalistas' }, { timeout: 5000 });

    await user.selectOptions(screen.getByLabelText('Status da avaliação'), 'Enviada');
    expect(screen.getAllByRole('row')).toHaveLength(2);

    await user.selectOptions(screen.getByLabelText('Status da avaliação'), 'Todos os status');
    await user.type(screen.getByLabelText('Buscar projeto ou equipe'), 'inexistente');
    expect(await screen.findByText('Nenhum projeto encontrado')).toBeInTheDocument();
  });

  it('sem finalistas mostra estado vazio', async () => {
    server.use(
      mswHttp.get(FINALISTS, () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    await renderEvaluator('/avaliador');
    expect(await screen.findByText('Nenhum projeto finalista')).toBeInTheDocument();
  });

  it('avisa quando o formulário final ainda não foi publicado (409)', async () => {
    server.use(
      mswHttp.get(FINALISTS, () =>
        HttpResponse.json(
          {
            error: {
              code: 'final_form_not_published',
              message: 'O formulário da etapa final ainda não foi publicado.',
              details: null,
            },
          },
          { status: 409 },
        ),
      ),
    );
    await renderEvaluator('/avaliador');
    expect(await screen.findByText('Avaliação final ainda não liberada')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Projetos finalistas' }),
    ).toBeInTheDocument();
  });

  it('mostra saudação na home acessada pelo item Início', async () => {
    await renderEvaluator('/');

    expect(await screen.findByRole('heading', { level: 1, name: 'Olá, Eva!' })).toBeInTheDocument();
  });

  it('mostra erro de carregamento', async () => {
    server.use(mswHttp.get(FINALISTS, () => HttpResponse.json(null, { status: 500 })));
    await renderEvaluator('/avaliador');
    expect(
      await screen.findByText('Não foi possível carregar os projetos finalistas.'),
    ).toBeInTheDocument();
  });
});
