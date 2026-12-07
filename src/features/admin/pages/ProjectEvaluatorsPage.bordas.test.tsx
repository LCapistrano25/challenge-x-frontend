import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http as mswHttp, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { PUBLISHED_EDITION_ID } from '@/mocks/fixtures/evaluation-setup';
import { server } from '@/mocks/server';
import { http } from '@/shared/lib/http';
import { resetAdminEditionSelection, selectAdminEdition } from '../hooks/useAdminEdition';
import { ProjectEvaluatorsPage } from './ProjectEvaluatorsPage';

const READ_ONLY = 'Edição encerrada: somente consulta.';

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

/** Encerra a edição em configuração da fixture (a publicada continua aberta) e devolve o id. */
async function closeSetupEdition() {
  const editions = (await http.get('/api/admin/editions')).data as {
    id: number;
    status: string;
  }[];
  const closed = editions.find((item) => item.status === 'SETUP')!;
  server.use(
    mswHttp.get('*/api/admin/editions', () =>
      HttpResponse.json(
        editions.map((item) => (item.id === closed.id ? { ...item, status: 'CLOSED' } : item)),
      ),
    ),
  );
  return closed.id;
}

const projectsTable = () =>
  screen.getByText('Portal de Extensão').closest('table') as HTMLTableElement;

describe('Avaliadores dos projetos: bordas da edição encerrada', () => {
  beforeEach(async () => {
    resetAdminEditionSelection();
    await http.post('/api/auth/sessions/password', {
      email: 'admin@exemplo.com',
      password: '123456',
    });
  });

  afterEach(() => resetAdminEditionSelection());

  it('encerrada: tabela sem nenhum botão e colunas alinhadas (sem célula de ações sobrando)', async () => {
    selectAdminEdition(await closeSetupEdition());
    renderPage();
    await screen.findByText('Portal de Extensão');

    expect(screen.getByText(READ_ONLY)).toBeVisible();
    const table = projectsTable();
    expect(within(table).queryAllByRole('button')).toHaveLength(0);
    const headers = within(table).getAllByRole('columnheader').length;
    expect(headers).toBe(4);
    for (const row of within(table).getAllByRole('row').slice(1)) {
      expect(within(row).getAllByRole('cell')).toHaveLength(headers);
    }
    expect(screen.getByRole('table', { name: 'Carga por professor' })).toBeInTheDocument();
  });

  it('encerrada: pelo teclado nenhum controle de troca ou sorteio recebe foco', async () => {
    selectAdminEdition(await closeSetupEdition());
    const user = renderPage();
    await screen.findByText('Portal de Extensão');

    const reached: string[] = [];
    for (let i = 0; i < 40; i++) {
      await user.tab();
      const el = document.activeElement as HTMLElement;
      if (el === document.body) break;
      reached.push(el.getAttribute('aria-label') ?? el.textContent ?? '');
    }
    expect(reached.filter((name) => /Trocar|Sortear/.test(name))).toEqual([]);
  });

  it('publicada: mantém Trocar e Sortear novamente, sem o aviso', async () => {
    selectAdminEdition(PUBLISHED_EDITION_ID);
    renderPage();
    await screen.findByText('Portal de Extensão');

    expect(screen.queryByText(READ_ONLY)).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Trocar / }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: /^Sortear novamente/ })).toHaveLength(2);
    expect(screen.getByRole('columnheader', { name: 'Ações' })).toBeInTheDocument();
  });

  it('trocar no seletor de encerrada para aberta (e de volta) atualiza aviso e controles', async () => {
    const closedId = await closeSetupEdition();
    selectAdminEdition(closedId);
    renderPage();
    await screen.findByText('Portal de Extensão');
    expect(screen.getByText(READ_ONLY)).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Trocar / })).not.toBeInTheDocument();

    act(() => selectAdminEdition(PUBLISHED_EDITION_ID));
    await waitFor(() => expect(screen.queryByText(READ_ONLY)).not.toBeInTheDocument());
    expect(await screen.findAllByRole('button', { name: /^Trocar / })).not.toHaveLength(0);
    expect(screen.getAllByRole('button', { name: /^Sortear novamente/ })).toHaveLength(2);
    expect(screen.getByRole('columnheader', { name: 'Ações' })).toBeInTheDocument();

    act(() => selectAdminEdition(closedId));
    expect(await screen.findByText(READ_ONLY)).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Trocar / })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Sortear novamente/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Ações' })).not.toBeInTheDocument();
  });

  it('encerrada e sem projetos: mostra o aviso e o estado vazio', async () => {
    selectAdminEdition(await closeSetupEdition());
    server.use(
      mswHttp.get('*/api/admin/editions/:editionId/evaluator-assignments', () =>
        HttpResponse.json({ needed: 2, projects: [], teachers: [] }),
      ),
    );
    renderPage();

    expect(await screen.findByText('Nenhum projeto com avaliadores')).toBeVisible();
    expect(screen.getByText(READ_ONLY)).toBeVisible();
    expect(screen.queryAllByRole('button', { name: /Trocar|Sortear/ })).toHaveLength(0);
  });
});
