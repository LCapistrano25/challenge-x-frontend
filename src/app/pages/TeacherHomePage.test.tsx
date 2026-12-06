import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { http as mswHttp, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { routes } from '@/app/router/routes';
import { AuthProvider, simulateMicrosoftLogin } from '@/features/auth';
import { buildTeacherProjects } from '@/mocks/fixtures/teacher-projects';
import { server } from '@/mocks/server';
import { http } from '@/shared/lib/http';

async function renderTeacher(path = '/professor') {
  await simulateMicrosoftLogin('professor@exemplo.com');
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return router;
}

const groups = () => screen.getAllByRole('article');
const stat = (label: string) => screen.getByText(label).closest('div');

describe('Painel de acompanhamento do professor', () => {
  it('mostra o título no cabeçalho, o resumo, o progresso, o prazo e a prioridade', async () => {
    await renderTeacher();

    expect(
      await screen.findByRole('heading', { name: 'Olá, Paulo!' }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('Bem-vindo ao seu painel de acompanhamento.'),
    ).toBeInTheDocument();

    expect(stat('projetos')).toHaveTextContent('6');
    expect(stat('para avaliar')).toHaveTextContent('3');
    expect(screen.getByText('2 de 6 entregas avaliadas')).toBeInTheDocument();

    expect(screen.getByRole('progressbar', { name: /progresso/i })).toHaveAttribute(
      'aria-valuenow',
      '33',
    );
    expect(screen.getByText('3 entregas aguardam sua avaliação.')).toBeInTheDocument();
    expect(
      screen.getByText(/Comece pelo Portal de Extensão, da Equipe Aurora/),
    ).toBeInTheDocument();
  });

  it('não oferece avaliação para equipe desclassificada', async () => {
    const data = buildTeacherProjects();
    data.results[0]!.team_status = 'DISQUALIFIED';
    server.use(mswHttp.get('*/api/teacher/projects', () => HttpResponse.json(data)));
    await renderTeacher();
    await screen.findAllByRole('article');

    const first = within(groups()[0]!);
    expect(await first.findByText('Equipe desclassificada')).toBeInTheDocument();
    expect(first.queryByRole('link', { name: /Avaliar entrega/ })).not.toBeInTheDocument();
    // Os contadores e a próxima avaliação também deixam a equipe de fora.
    expect(stat('para avaliar')).toHaveTextContent('2');
    expect(screen.getByText('2 entregas aguardam sua avaliação.')).toBeInTheDocument();
    expect(screen.getByText('2 de 5 entregas avaliadas')).toBeInTheDocument();
    expect(screen.queryByText(/Comece pelo Portal de Extensão/)).not.toBeInTheDocument();
  });

  it('lista um bloco por projeto, com etapa, status e ação', async () => {
    await renderTeacher();
    await screen.findAllByRole('article');

    expect(groups()).toHaveLength(6);
    const first = within(groups()[0]!);
    expect(first.getByRole('heading', { name: 'Portal de Extensão' })).toBeInTheDocument();
    expect(first.getByText('Proposta de solução')).toBeInTheDocument();
    expect(first.getByText('Pendente de Avaliação')).toBeInTheDocument();
    expect(
      first.getByRole('link', {
        name: /^Avaliar entrega.*Portal de Extensão, Proposta de solução$/,
      }),
    ).toHaveAttribute('href', '/professor/projetos/41/etapas/22');
    const notSent = within(groups()[3]!);
    expect(notSent.getByText('Não enviada')).toBeInTheDocument();
    expect(notSent.getByText('Sem entrega')).toBeInTheDocument();
    expect(notSent.queryByRole('link')).not.toBeInTheDocument();
    expect(within(groups()[5]!).getByRole('link', { name: /^Ver avaliação/ })).toBeInTheDocument();
    expect(
      screen.getByText('Exibindo 6 de 6 entregas • Projetos com avaliação pendente primeiro'),
    ).toBeInTheDocument();
  });

  it('junta as etapas do mesmo projeto, em ordem, e conta o projeto uma vez', async () => {
    const data = buildTeacherProjects();
    const base = data.results[0]!;
    data.results = [
      { ...base, stage: { id: 23, name: 'Protótipo', order: 3 } },
      { ...base, stage: { id: 22, name: 'Ideação', order: 2 } },
    ];
    server.use(mswHttp.get('*/api/teacher/projects', () => HttpResponse.json(data)));
    await renderTeacher();
    await screen.findAllByRole('article');

    expect(groups()).toHaveLength(1);
    expect(
      within(groups()[0]!)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([expect.stringMatching(/^Ideação/), expect.stringMatching(/^Protótipo/)]);
    expect(stat('projeto')).toHaveTextContent('1');
  });

  it('avisa quando não há nada para avaliar', async () => {
    const data = buildTeacherProjects();
    data.results = data.results.map((r) => ({ ...r, my_evaluation_status: 'FINALIZED' }));
    server.use(mswHttp.get('*/api/teacher/projects', () => HttpResponse.json(data)));
    await renderTeacher();

    expect(
      await screen.findByText('Nenhuma entrega aguardando sua avaliação.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Avaliar próximo projeto' })).not.toBeInTheDocument();
  });

  it('filtra por status, por curso e por texto', async () => {
    await renderTeacher();
    await screen.findAllByRole('article');

    fireEvent.change(screen.getByLabelText('Status da entrega'), {
      target: { value: 'EVALUATED' },
    });
    expect(groups()).toHaveLength(2);
    expect(screen.getByText(/Exibindo 2 de 6 entregas/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Status da entrega'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Curso vinculado'), {
      target: { value: '2' },
    });
    expect(groups()).toHaveLength(2);

    fireEvent.change(screen.getByLabelText('Curso vinculado'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Buscar projeto ou equipe'), {
      target: { value: 'aurora' },
    });
    expect(groups()).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Portal de Extensão' })).toBeInTheDocument();
  });

  it('mostra o estado vazio e permite limpar os filtros', async () => {
    await renderTeacher();
    await screen.findAllByRole('article');

    fireEvent.change(screen.getByLabelText('Buscar projeto ou equipe'), {
      target: { value: 'zzz' },
    });

    expect(screen.getByRole('heading', { name: 'Nenhum projeto encontrado' })).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Limpar filtros' })[0]!);
    expect(groups()).toHaveLength(6);
  });

  it('abre os filtros de curso e status pelo botão do celular', async () => {
    await renderTeacher();

    const toggle = await screen.findByRole('button', { name: 'Filtros' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });

  it('"Avaliar próximo projeto" leva à entrega de maior prioridade', async () => {
    const router = await renderTeacher();

    fireEvent.click(await screen.findByRole('link', { name: 'Avaliar próximo projeto' }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/professor/projetos/41/etapas/22'),
    );
    expect(
      await screen.findByRole('heading', { name: 'Avaliação da Entrega' }),
    ).toBeInTheDocument();
  });

  it('sem projetos nos cursos mostra o estado vazio', async () => {
    server.use(
      mswHttp.get('*/api/teacher/projects', () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    await renderTeacher();

    expect(
      await screen.findByRole('heading', { name: 'Nenhum projeto nos seus cursos' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Seus projetos aparecem aqui depois do sorteio, ao fim da formação das equipes\./,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });

  it('mostra erro com opção de tentar de novo', async () => {
    server.use(
      mswHttp.get('*/api/teacher/projects', () =>
        HttpResponse.json({ message: 'erro' }, { status: 500 }),
      ),
    );
    await renderTeacher();

    expect(await screen.findByText('Não foi possível carregar o painel')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
  });

  it('só professor acessa a API do painel', async () => {
    await simulateMicrosoftLogin('academico@exemplo.com');

    await expect(http.get('/api/teacher/projects')).rejects.toMatchObject({
      response: { status: 403 },
    });
  });
});
