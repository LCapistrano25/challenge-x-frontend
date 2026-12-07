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

function HeaderProbe({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<PageHeaderContent | null>(null);
  return (
    <PageHeaderSetterContext.Provider value={setContent}>
      <PageHeaderContentContext.Provider value={content}>
        {children}
      </PageHeaderContentContext.Provider>
    </PageHeaderSetterContext.Provider>
  );
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter>
          <HeaderProbe>
            <FinalFormPage />
          </HeaderProbe>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

type Q = { prompt: string; kind: 'SCORE' | 'CONCEPT' | 'TEXT'; max_score: string | null };

function serveForm(questions: Q[], published = false) {
  server.use(
    mswHttp.get('*/api/admin/editions/:editionId/final-form', () =>
      HttpResponse.json({
        id: 1,
        edition_id: PUBLISHED_EDITION_ID,
        title: 'Banca',
        published,
        questions: questions.map((q, i) => ({ id: i + 1, order: i + 1, ...q })),
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      }),
    ),
  );
}

const score = (prompt: string, max: string | null): Q => ({
  prompt,
  kind: 'SCORE',
  max_score: max,
});

beforeEach(async () => {
  resetAdminEditionSelection();
  selectAdminEdition(PUBLISHED_EDITION_ID);
  await http.post('/api/auth/sessions/password', {
    email: 'admin@exemplo.com',
    password: '123456',
  });
});

describe('FinalFormPage: layout', () => {
  it('mostra a situação: Rascunho ou Publicado', async () => {
    serveForm([score('A', '10.00')]);
    renderPage();
    expect(await screen.findByText('Rascunho')).toBeInTheDocument();
  });

  it('mostra Publicado quando o formulário já foi publicado', async () => {
    serveForm([score('A', '10.00')], true);
    renderPage();
    expect(await screen.findByText('Publicado')).toBeInTheDocument();
    expect(screen.queryByText('Rascunho')).not.toBeInTheDocument();
  });

  it('resume perguntas, nota total e respostas escritas, reagindo ao rascunho', async () => {
    const user = userEvent.setup({ delay: null });
    serveForm([
      score('A', '10.00'),
      score('B', '10.00'),
      { prompt: 'C', kind: 'TEXT', max_score: null },
    ]);
    renderPage();
    const summary = await screen.findByRole('group', { name: 'Resumo do formulário' });
    expect(within(summary).getByText('Perguntas').nextSibling).toHaveTextContent('3');
    expect(within(summary).getByText('Nota total possível').nextSibling).toHaveTextContent('20,0');
    expect(within(summary).getByText('Respostas escritas').nextSibling).toHaveTextContent('1');

    await user.click(screen.getByRole('button', { name: 'Adicionar pergunta' }));
    // vazio e inválido são ignorados; vírgula vale
    await user.type(screen.getByLabelText('Nota máxima *'), '2,5');
    expect(within(summary).getByText('Nota total possível').nextSibling).toHaveTextContent('22,5');
    await user.clear(screen.getByLabelText('Nota máxima *'));
    await user.type(screen.getByLabelText('Nota máxima *'), 'abc');
    expect(within(summary).getByText('Nota total possível').nextSibling).toHaveTextContent('20,0');
    expect(within(summary).getByText('Perguntas').nextSibling).toHaveTextContent('4');
  });

  it('sem perguntas: zeros e nota total 0,0', async () => {
    renderPage();
    const summary = await screen.findByRole('group', { name: 'Resumo do formulário' });
    expect(within(summary).getByText('Perguntas').nextSibling).toHaveTextContent('0');
    expect(within(summary).getByText('Nota total possível').nextSibling).toHaveTextContent('0,0');
  });

  it('abre só a primeira pergunta e recolhe as demais em linhas-botão', async () => {
    const user = userEvent.setup({ delay: null });
    serveForm([
      score('Clareza do pitch', '10.00'),
      { prompt: '', kind: 'CONCEPT', max_score: null },
      { prompt: 'Comentário livre', kind: 'TEXT', max_score: null },
    ]);
    renderPage();
    expect(await screen.findByLabelText('Pergunta 1 *')).toBeInTheDocument();
    expect(screen.queryByLabelText('Pergunta 2 *')).not.toBeInTheDocument();

    const second = screen.getByRole('button', { name: /Pergunta 2/ });
    expect(second).toHaveAttribute('aria-expanded', 'false');
    expect(second).toHaveTextContent('Sem texto');
    expect(second).toHaveTextContent('Conceito');
    expect(screen.getByRole('button', { name: /Pergunta 3/ })).toHaveTextContent('Texto');

    await user.click(second);
    expect(screen.getByLabelText('Pergunta 2 *')).toBeInTheDocument();
    expect(screen.queryByLabelText('Pergunta 1 *')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Pergunta 1/ })).toHaveTextContent(
      'Clareza do pitch',
    );
    expect(screen.getByRole('button', { name: /Pergunta 1/ })).toHaveTextContent('Nota até 10,0');
  });

  it('trunca enunciado longo com reticências', async () => {
    serveForm([score('x', '10.00'), score('y'.repeat(120), '5.00')]);
    renderPage();
    const row = await screen.findByRole('button', { name: /Pergunta 2/ });
    expect(row).toHaveTextContent('…');
    expect(row.textContent).not.toContain('y'.repeat(120));
  });

  it('abre sozinha a pergunta com erro ao salvar', async () => {
    const user = userEvent.setup({ delay: null });
    serveForm([score('Boa', '10.00'), score('Outra', '10.00')]);
    renderPage();
    await user.click(await screen.findByRole('button', { name: /Pergunta 2/ }));
    await user.clear(screen.getByLabelText('Pergunta 2 *'));
    await user.click(screen.getByRole('button', { name: /Pergunta 1/ }));
    await user.click(screen.getByRole('button', { name: 'Salvar formulário' }));
    expect(await screen.findByLabelText('Pergunta 2 *')).toBeInTheDocument();
    expect(screen.getByText('Informe o enunciado.')).toBeInTheDocument();
  });

  it('formulário fechado continua somente leitura, mas as perguntas abrem para leitura', async () => {
    const user = userEvent.setup({ delay: null });
    const editions = (await http.get('/api/admin/editions')).data as { id: number }[];
    server.use(
      mswHttp.get('*/api/admin/editions', () =>
        HttpResponse.json(
          editions.map((item) =>
            item.id === PUBLISHED_EDITION_ID ? { ...item, status: 'CLOSED' } : item,
          ),
        ),
      ),
    );
    serveForm([score('A', '10.00'), score('B', '10.00')], true);
    renderPage();
    expect(await screen.findByLabelText('Pergunta 1 *')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Adicionar pergunta' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Remover pergunta 1' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: /Pergunta 2/ }));
    expect(screen.getByLabelText('Pergunta 2 *')).toBeDisabled();
  });

  it('mostra o estado de salvamento no lugar do botão apagado', async () => {
    const user = userEvent.setup({ delay: null });
    serveForm([score('A', '10.00')]);
    renderPage();
    expect(await screen.findByText('Tudo salvo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Salvar formulário' })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Pergunta 1 *'), ' mais');
    expect(screen.getByText('Há alterações não salvas. Salve antes de publicar.')).toBeVisible();
    expect(screen.queryByText('Tudo salvo')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salvar formulário' })).toBeEnabled();
  });

  it('remove pergunta vazia direto e pede confirmação se tem texto', async () => {
    const user = userEvent.setup({ delay: null });
    serveForm([score('Clareza', '10.00')]);
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Adicionar pergunta' }));
    // nova (vazia) abre e some sem confirmação
    await user.click(screen.getByRole('button', { name: 'Remover pergunta 2' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Pergunta 2/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Pergunta 1/ }));
    await user.click(screen.getByRole('button', { name: 'Remover pergunta 1' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Remover a pergunta 1?')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Remover' }));
    expect(screen.queryByLabelText('Pergunta 1 *')).not.toBeInTheDocument();
    expect(screen.getByText('Nenhuma pergunta')).toBeInTheDocument();
  });

  it('o diálogo de publicar traz o resumo e o aviso', async () => {
    const user = userEvent.setup({ delay: null });
    serveForm([score('A', '10.00'), score('B', '5.50')]);
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Publicar formulário' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('2 perguntas, nota total possível 15,5');
    expect(dialog).toHaveTextContent(
      'Depois da primeira resposta, o formulário não pode mais mudar.',
    );
    await waitFor(() => expect(dialog).toBeVisible());
  });
});
