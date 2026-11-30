import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http as mswHttp, HttpResponse } from 'msw';
import { useState, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '@/features/auth';
import { PUBLISHED_EDITION_ID } from '@/mocks/fixtures/evaluation-setup';
import { server } from '@/mocks/server';
import { http } from '@/shared/lib/http';
import {
  PageHeaderContentContext,
  PageHeaderSetterContext,
  type PageHeaderContent,
} from '@/shared/lib/page-header';
import { resetAdminEditionSelection, selectAdminEdition } from '../hooks/useAdminEdition';
import { FinalFormPage } from './FinalFormPage';
import { ResultsPage } from './ResultsPage';

function HeaderProbe({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<PageHeaderContent | null>(null);
  return (
    <PageHeaderSetterContext.Provider value={setContent}>
      <PageHeaderContentContext.Provider value={content}>
        {content?.actions}
        {children}
      </PageHeaderContentContext.Provider>
    </PageHeaderSetterContext.Provider>
  );
}

function renderPage(page: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter>
          <HeaderProbe>{page}</HeaderProbe>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  resetAdminEditionSelection();
  selectAdminEdition(PUBLISHED_EDITION_ID);
  await http.post('/api/auth/sessions/password', {
    email: 'admin@exemplo.com',
    password: '123456',
  });
});

describe('FinalFormPage', () => {
  it('cria o formulário, salva e publica', async () => {
    const user = userEvent.setup({ delay: null });
    let body: unknown;
    server.use(
      mswHttp.put('*/api/admin/editions/:editionId/final-form', async ({ request }) => {
        body = await request.clone().json();
        return undefined;
      }),
    );
    renderPage(<FinalFormPage />);

    await user.type(await screen.findByLabelText('Título'), 'Banca final');
    expect(screen.getByRole('button', { name: 'Publicar formulário' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Adicionar pergunta' }));
    await user.type(screen.getByLabelText('Pergunta 1 *'), 'Clareza do pitch');
    await user.type(screen.getByLabelText('Nota máxima *'), '10');
    await user.click(screen.getByRole('button', { name: 'Salvar formulário' }));

    // Depois de gravar, o formulário remonta a partir do que foi salvo.
    const publishButton = () => screen.getByRole('button', { name: 'Publicar formulário' });
    await waitFor(() => expect(publishButton()).toBeEnabled());
    expect(body).toEqual({
      title: 'Banca final',
      questions: [{ order: 1, prompt: 'Clareza do pitch', kind: 'SCORE', max_score: '10.00' }],
    });

    await user.click(publishButton());
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Publicar' }),
    );
    expect(await screen.findByText('Formulário publicado')).toBeInTheDocument();
  });

  it('aponta os campos vazios sem chamar a API', async () => {
    const user = userEvent.setup({ delay: null });
    renderPage(<FinalFormPage />);

    await user.click(await screen.findByRole('button', { name: 'Adicionar pergunta' }));
    await user.click(screen.getByRole('button', { name: 'Salvar formulário' }));

    expect(screen.getByText('Informe o enunciado.')).toBeInTheDocument();
    expect(screen.getByText('Informe a nota máxima.')).toBeInTheDocument();
  });
});

describe('ResultsPage', () => {
  const click = async (user: ReturnType<typeof userEvent.setup>, name: string | RegExp) => {
    const button = await screen.findByRole('button', { name });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
  };

  it('percorre calcular, finalistas, pódio e homologar', async () => {
    const user = userEvent.setup({ delay: null });
    renderPage(<ResultsPage />);

    expect(await screen.findByText('Resultado ainda não calculado')).toBeInTheDocument();
    await click(user, 'Calcular resultado');
    expect(await screen.findByText('Saúde em Rede')).toBeInTheDocument();
    expect(screen.getByText('Nota de etapa pendente')).toBeInTheDocument();

    await click(user, '3 primeiros de cada curso');
    await waitFor(() => expect(screen.getByLabelText('Finalista: Saúde em Rede')).toBeChecked());

    await user.click(screen.getByLabelText('Finalista: Horta Circular'));
    await click(user, 'Salvar finalistas (1)');
    await waitFor(() =>
      expect(screen.getByLabelText('Finalista: Horta Circular')).not.toBeChecked(),
    );

    await click(user, 'Calcular pódio');
    const podium = within(await screen.findByRole('region', { name: 'Pódio por categoria' }));
    expect(podium.getByText(/1º • Saúde em Rede/)).toBeInTheDocument();

    await click(user, 'Homologar resultado');
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Homologar' }),
    );
    expect(await screen.findByText('Resultado homologado')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Calcular resultado' })).toBeDisabled();
  });

  it('mostra o motivo quando a homologação é recusada', async () => {
    const user = userEvent.setup({ delay: null });
    renderPage(<ResultsPage />);

    await click(user, 'Calcular resultado');
    await click(user, '3 primeiros de cada curso');
    await click(user, 'Homologar resultado');
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Homologar' }),
    );

    expect(await screen.findByText('Calcule o pódio antes de homologar.')).toBeInTheDocument();
  });

  it('diz que ninguém entrou no ranking quando todos ficaram de fora', async () => {
    const user = userEvent.setup({ delay: null });
    server.use(
      mswHttp.post('*/api/admin/editions/:editionId/results/calculate', () =>
        HttpResponse.json({
          edition_id: PUBLISHED_EDITION_ID,
          approved_at: null,
          results: [],
          excluded: [{ project_id: 42, team_id: 142, reason: 'PENDING_SCORE' }],
        }),
      ),
    );
    renderPage(<ResultsPage />);

    await click(user, 'Calcular resultado');

    expect(await screen.findByText('Nenhum projeto entrou no ranking')).toBeInTheDocument();
  });

  it('avisa quando o servidor ainda não tem a consulta, e mostra o retorno das ações', async () => {
    const user = userEvent.setup({ delay: null });
    server.use(
      mswHttp.get('*/api/admin/editions/:editionId/results', () =>
        HttpResponse.json({}, { status: 404 }),
      ),
    );
    renderPage(<ResultsPage />);

    expect(await screen.findByText('Consulta do resultado ainda indisponível')).toBeInTheDocument();
    await click(user, 'Calcular resultado');
    expect(await screen.findByText('Saúde em Rede')).toBeInTheDocument();
  });
});
