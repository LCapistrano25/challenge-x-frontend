import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http as mswHttp, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { server } from '@/mocks/server';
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
