import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http as mswHttp, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { server } from '@/mocks/server';
import { notify } from '@/shared/ui';
import { http } from '@/shared/lib/http';
import { ProjectEvaluatorsPage } from './ProjectEvaluatorsPage';

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ProjectEvaluatorsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup({ delay: null });
}

const rowOf = (title: string) => within(screen.getByText(title).closest('tr')!);

describe('Avaliadores dos projetos (administração)', () => {
  beforeEach(async () => {
    await http.post('/api/auth/sessions/password', {
      email: 'admin@exemplo.com',
      password: '123456',
    });
  });

  it('mostra cada projeto com seus avaliadores, a carga por professor e os avisos', async () => {
    renderPage();
    expect(await screen.findByText('Monitoramento inteligente do consumo de água')).toBeVisible();

    const aurora = rowOf('Monitoramento inteligente do consumo de água');
    expect(aurora.getByText('Carla Mendes')).toBeInTheDocument();
    expect(aurora.getByText('Rafael Nunes')).toBeInTheDocument();
    expect(aurora.queryByText(/Faltam|Falta/)).not.toBeInTheDocument();

    expect(rowOf('Portal de Extensão').getByText('Falta 1 avaliador')).toBeInTheDocument();

    // Título vazio na API: a linha mostra a equipe.
    const cerrado = within(screen.getByText('Sem título').closest('tr')!);
    expect(cerrado.getByText('Equipe Cerrado')).toBeInTheDocument();
    expect(cerrado.getByText('Indisponível')).toBeInTheDocument();
    expect(cerrado.getByText('Faltam 2 avaliadores')).toBeInTheDocument();

    const load = within(screen.getByRole('table', { name: 'Carga por professor' }));
    expect(load.getByRole('row', { name: /Carla Mendes\s+2/ })).toBeInTheDocument();
    expect(load.getByRole('row', { name: /Helena Costa\s+0/ })).toBeInTheDocument();
  });

  it('oferece "Sortear novamente" só com vaga ou avaliador indisponível', async () => {
    renderPage();
    await screen.findByText('Portal de Extensão');

    expect(screen.getAllByRole('button', { name: /^Sortear novamente/ })).toHaveLength(2);
    expect(
      rowOf('Monitoramento inteligente do consumo de água').queryByRole('button', {
        name: /Sortear novamente/,
      }),
    ).not.toBeInTheDocument();
  });

  it('sorteia de novo e preenche a vaga do projeto', async () => {
    const user = renderPage();
    await screen.findByText('Portal de Extensão');

    await user.click(
      rowOf('Portal de Extensão').getByRole('button', {
        name: 'Sortear novamente Portal de Extensão',
      }),
    );

    await waitFor(() =>
      expect(rowOf('Portal de Extensão').getByText('Rafael Nunes')).toBeInTheDocument(),
    );
    expect(rowOf('Portal de Extensão').queryByText(/Falta/)).not.toBeInTheDocument();
    expect(
      rowOf('Portal de Extensão').queryByRole('button', { name: /Sortear novamente/ }),
    ).not.toBeInTheDocument();
  });

  it('troca um avaliador oferecendo só professores do curso ainda não atribuídos', async () => {
    const user = renderPage();
    await screen.findByText('Portal de Extensão');

    await user.click(
      rowOf('Portal de Extensão').getByRole('button', {
        name: 'Trocar Carla Mendes em Portal de Extensão',
      }),
    );
    const dialog = within(await screen.findByRole('dialog', { name: 'Trocar avaliador' }));
    const select = await dialog.findByLabelText('Novo avaliador');
    await waitFor(() => expect(within(select).getByText('Rafael Nunes')).toBeInTheDocument());
    // Carla já está no projeto; Helena é de outro curso; Marcos está inativo.
    expect(within(select).queryByText('Carla Mendes')).not.toBeInTheDocument();
    expect(within(select).queryByText('Helena Costa')).not.toBeInTheDocument();
    expect(within(select).queryByText('Marcos Lima')).not.toBeInTheDocument();

    await user.selectOptions(select, 'Rafael Nunes');
    await user.click(dialog.getByRole('button', { name: 'Trocar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() =>
      expect(rowOf('Portal de Extensão').getByText('Rafael Nunes')).toBeInTheDocument(),
    );
    expect(rowOf('Portal de Extensão').queryByText('Carla Mendes')).not.toBeInTheDocument();
  });

  it('mostra o erro da API ao trocar e mantém o diálogo aberto', async () => {
    server.use(
      mswHttp.post('*/api/admin/projects/:projectId/evaluators/:userId/replace', () =>
        HttpResponse.json(
          { error: { code: 'validation_error', message: 'Professor inativo.', details: null } },
          { status: 400 },
        ),
      ),
    );
    const user = renderPage();
    await screen.findByText('Portal de Extensão');
    await user.click(
      rowOf('Portal de Extensão').getByRole('button', {
        name: 'Trocar Carla Mendes em Portal de Extensão',
      }),
    );
    const dialog = within(await screen.findByRole('dialog', { name: 'Trocar avaliador' }));
    const select = await dialog.findByLabelText('Novo avaliador');
    await waitFor(() => expect(within(select).getByText('Rafael Nunes')).toBeInTheDocument());
    await user.selectOptions(select, 'Rafael Nunes');
    await user.click(dialog.getByRole('button', { name: 'Trocar' }));

    expect(await dialog.findByText('Professor inativo.')).toBeInTheDocument();
  });

  it('edição encerrada: mostra a lista só para consulta, sem trocar nem sortear', async () => {
    const editions = (await http.get('/api/admin/editions')).data as { id: number }[];
    server.use(
      mswHttp.get('*/api/admin/editions', () =>
        HttpResponse.json(editions.map((item) => ({ ...item, status: 'CLOSED' }))),
      ),
    );
    renderPage();

    expect(await screen.findByText('Portal de Extensão')).toBeVisible();
    expect(rowOf('Portal de Extensão').getByText('Carla Mendes')).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Carga por professor' })).toBeInTheDocument();
    expect(screen.getByText('Edição encerrada: somente consulta.')).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Trocar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Sortear novamente/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Ações' })).not.toBeInTheDocument();
  });

  it('edição aberta: não mostra o aviso de somente consulta', async () => {
    renderPage();
    await screen.findByText('Portal de Extensão');
    expect(screen.queryByText('Edição encerrada: somente consulta.')).not.toBeInTheDocument();
  });

  it('trata a lista vazia e o erro de carregamento', async () => {
    server.use(
      mswHttp.get('*/api/admin/editions/:editionId/evaluator-assignments', () =>
        HttpResponse.json({ needed: 2, projects: [], teachers: [] }),
      ),
    );
    renderPage();
    expect(await screen.findByText('Nenhum projeto com avaliadores')).toBeInTheDocument();
  });

  it('avisa quando a lista não carrega e permite tentar de novo', async () => {
    server.use(
      mswHttp.get(
        '*/api/admin/editions/:editionId/evaluator-assignments',
        () => new HttpResponse(null, { status: 500 }),
        { once: true },
      ),
    );
    const user = renderPage();
    expect(await screen.findByText('Não foi possível carregar os avaliadores.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByText('Portal de Extensão')).toBeInTheDocument();
  });
});

describe('Avaliadores dos projetos: bordas', () => {
  beforeEach(async () => {
    await http.post('/api/auth/sessions/password', {
      email: 'admin@exemplo.com',
      password: '123456',
    });
  });

  afterEach(() => vi.restoreAllMocks());

  const closedEdition = {
    id: 9,
    year: 2025,
    semester: 2,
    name: 'Desafio X 2025/2',
    status: 'CLOSED',
    regulation_url: null,
    min_members: 3,
    max_members: 5,
    published_at: '2025-08-01T00:00:00Z',
    closed_at: '2025-12-01T00:00:00Z',
    created_at: '2025-07-01T00:00:00Z',
    updated_at: '2025-12-01T00:00:00Z',
  };

  it('edição encerrada só consulta: sem "Trocar" nem "Sortear novamente"', async () => {
    server.use(mswHttp.get('*/api/admin/editions', () => HttpResponse.json([closedEdition])));
    renderPage();
    await screen.findByText('Portal de Extensão');

    expect(screen.queryByRole('button', { name: /^Trocar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Sortear novamente/ })).not.toBeInTheDocument();
    // A carga e os avisos continuam à vista.
    expect(screen.getByText('Falta 1 avaliador')).toBeInTheDocument();
  });

  it('sem edição cadastrada mostra a lista vazia, sem erro', async () => {
    server.use(mswHttp.get('*/api/admin/editions', () => HttpResponse.json([])));
    renderPage();

    expect(await screen.findByText('Nenhum projeto com avaliadores')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Os projetos aparecem aqui depois do sorteio, ao fim da formação das equipes.',
      ),
    ).toBeInTheDocument();
  });

  it('sorteio que não completa avisa que falta professor no curso', async () => {
    const info = vi.spyOn(notify, 'info');
    server.use(
      mswHttp.post('*/api/admin/projects/:projectId/evaluators/draw', () =>
        HttpResponse.json({
          project_id: 41,
          title: 'Portal de Extensão',
          team: { id: 13, name: 'Equipe Boreal', code: 'DXB9M4' },
          course: { id: 1, name: 'Engenharia de Software' },
          evaluators: [{ user_id: 1, name: 'Carla Mendes', available: true }],
          missing: 1,
        }),
      ),
    );
    const user = renderPage();
    await screen.findByText('Portal de Extensão');

    await user.click(screen.getByRole('button', { name: 'Sortear novamente Portal de Extensão' }));

    await waitFor(() =>
      expect(info).toHaveBeenCalledWith(
        'Falta 1 avaliador: não há outro professor ativo no curso.',
      ),
    );
  });

  it('sorteio recusado mostra a mensagem da API e mantém a linha', async () => {
    const error = vi.spyOn(notify, 'error');
    server.use(
      mswHttp.post('*/api/admin/projects/:projectId/evaluators/draw', () =>
        HttpResponse.json(
          { error: { code: 'edition_closed', message: 'Edição encerrada.', details: null } },
          { status: 409 },
        ),
      ),
    );
    const user = renderPage();
    await screen.findByText('Portal de Extensão');

    await user.click(screen.getByRole('button', { name: 'Sortear novamente Portal de Extensão' }));

    await waitFor(() =>
      expect(error).toHaveBeenCalledWith('A edição está encerrada e não pode ser alterada.'),
    );
    expect(rowOf('Portal de Extensão').getByText('Falta 1 avaliador')).toBeInTheDocument();
    expect(
      rowOf('Portal de Extensão').getByRole('button', { name: /Sortear novamente/ }),
    ).toBeEnabled();
  });

  it('pede só professores ativos do curso do projeto e avisa quando não há substituto', async () => {
    const urls: URL[] = [];
    server.use(
      mswHttp.get('*/api/admin/teachers', ({ request }) => {
        urls.push(new URL(request.url));
        return HttpResponse.json({ count: 0, next: null, previous: null, results: [] });
      }),
    );
    const user = renderPage();
    await screen.findByText('Portal de Extensão');

    await user.click(
      screen.getByRole('button', { name: 'Trocar Carla Mendes em Portal de Extensão' }),
    );
    const dialog = within(await screen.findByRole('dialog', { name: 'Trocar avaliador' }));

    expect(await dialog.findByText('Nenhum outro professor ativo no curso.')).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Trocar' })).toBeDisabled();
    expect(urls.at(-1)?.searchParams.get('course_id')).toBe('1');
    expect(urls.at(-1)?.searchParams.get('active')).toBe('true');
  });

  it('avaliador indisponível também pode ser trocado, com o nome da equipe quando falta título', async () => {
    const user = renderPage();
    await screen.findByText('Portal de Extensão');

    await user.click(screen.getByRole('button', { name: 'Trocar Marcos Lima em Equipe Cerrado' }));

    const dialog = await screen.findByRole('dialog', { name: 'Trocar avaliador' });
    expect(within(dialog).getByText('Quem assume o lugar de Marcos Lima.')).toBeInTheDocument();
  });

  it('cancelar a troca não chama a API e reabre limpo', async () => {
    let calls = 0;
    server.use(
      mswHttp.post('*/api/admin/projects/:projectId/evaluators/:userId/replace', () => {
        calls += 1;
        return new HttpResponse(null, { status: 500 });
      }),
    );
    const user = renderPage();
    await screen.findByText('Portal de Extensão');
    const open = () =>
      user.click(screen.getByRole('button', { name: 'Trocar Carla Mendes em Portal de Extensão' }));

    await open();
    let dialog = within(await screen.findByRole('dialog', { name: 'Trocar avaliador' }));
    const select = await dialog.findByLabelText('Novo avaliador');
    await waitFor(() => expect(within(select).getByText('Rafael Nunes')).toBeInTheDocument());
    await user.selectOptions(select, 'Rafael Nunes');
    await user.click(dialog.getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await open();
    dialog = within(await screen.findByRole('dialog', { name: 'Trocar avaliador' }));
    expect(await dialog.findByLabelText('Novo avaliador')).toHaveValue('');
    expect(dialog.getByRole('button', { name: 'Trocar' })).toBeDisabled();
    expect(calls).toBe(0);
  });
});
