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

    // a anterior abre sozinha
    await user.click(screen.getByRole('button', { name: 'Remover pergunta 1' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Remover a pergunta 1?')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Remover' }));
    expect(screen.queryByLabelText('Pergunta 1 *')).not.toBeInTheDocument();
    expect(screen.getByText('Nenhuma pergunta')).toBeInTheDocument();
  });

  it('ao remover a pergunta aberta, abre a vizinha (a anterior se era a última)', async () => {
    const user = userEvent.setup({ delay: null });
    serveForm([score('Um', '10.00'), score('Dois', '10.00'), score('Tres', '10.00')]);
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Remover pergunta 1' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remover' }),
    );
    // a antiga 2 vira a 1 e abre
    expect(screen.getByLabelText('Pergunta 1 *')).toHaveValue('Dois');
    await user.click(screen.getByRole('button', { name: /Pergunta 2/ }));
    await user.click(screen.getByRole('button', { name: 'Remover pergunta 2' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remover' }),
    );
    expect(screen.getByLabelText('Pergunta 1 *')).toHaveValue('Dois');
  });

  it('com 0 perguntas, Adicionar leva o foco ao enunciado da pergunta 1', async () => {
    const user = userEvent.setup({ delay: null });
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Adicionar pergunta' }));
    expect(screen.getByLabelText('Pergunta 1 *')).toHaveFocus();
  });

  it('Adicionar não muda de lugar quando Salvar aparece', async () => {
    const user = userEvent.setup({ delay: null });
    renderPage();
    const add = await screen.findByRole('button', { name: 'Adicionar pergunta' });
    const group = add.parentElement;
    expect(group).not.toContainElement(screen.queryByRole('button', { name: 'Salvar formulário' }));
    await user.type(screen.getByLabelText('Título'), 'x');
    const save = screen.getByRole('button', { name: 'Salvar formulário' });
    expect(group).not.toContainElement(save);
    expect(add.parentElement).toBe(group);
  });

  it('leva o foco ao enunciado ao abrir uma pergunta e ao adicionar', async () => {
    const user = userEvent.setup({ delay: null });
    serveForm([score('Um', '10.00'), score('Dois', '10.00')]);
    renderPage();
    await user.click(await screen.findByRole('button', { name: /Pergunta 2/ }));
    expect(screen.getByLabelText('Pergunta 2 *')).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Adicionar pergunta' }));
    expect(screen.getByLabelText('Pergunta 3 *')).toHaveFocus();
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

const concept = (prompt: string, max: string | null = null): Q => ({
  prompt,
  kind: 'CONCEPT',
  max_score: max,
});
const text = (prompt: string, max: string | null = null): Q => ({
  prompt,
  kind: 'TEXT',
  max_score: max,
});

/** Servidor com estado: o PUT grava e o GET devolve o gravado (ids novos, como a API). */
function serveStateful(questions: Q[]) {
  let current = {
    id: 1,
    edition_id: PUBLISHED_EDITION_ID,
    title: 'Banca',
    published: false,
    questions: questions.map((q, i) => ({ id: i + 1, order: i + 1, ...q })),
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
  server.use(
    mswHttp.get('*/api/admin/editions/:editionId/final-form', () => HttpResponse.json(current)),
    mswHttp.put('*/api/admin/editions/:editionId/final-form', async ({ request }) => {
      const body = (await request.json()) as { title: string | null; questions: Q[] };
      current = {
        ...current,
        title: body.title ?? '',
        questions: body.questions.map((q, i) => ({ ...q, id: 100 + i, order: i + 1 })),
      };
      return HttpResponse.json(current);
    }),
  );
}

function summaryValue(label: string) {
  const summary = screen.getByRole('group', { name: 'Resumo do formulário' });
  return within(summary).getByText(label).nextSibling;
}

async function closeEdition() {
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
}

describe('FinalFormPage: bordas', () => {
  it('remover a pergunta aberta abre a vizinha e mantém as outras recolhidas', async () => {
    const user = userEvent.setup({ delay: null });
    serveForm([score('Um', '10.00'), score('Dois', '10.00'), score('Tres', '10.00')]);
    renderPage();
    await user.click(await screen.findByRole('button', { name: /Pergunta 2/ }));
    await user.click(screen.getByRole('button', { name: 'Remover pergunta 2' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remover' }),
    );
    expect(summaryValue('Perguntas')).toHaveTextContent('2');
    expect(screen.getAllByRole('button', { name: /^Pergunta \d/ })).toHaveLength(1);
    expect(screen.getByLabelText('Pergunta 2 *')).toHaveValue('Tres');
  });

  it('remover a única pergunta mostra o estado vazio e zera o resumo', async () => {
    const user = userEvent.setup({ delay: null });
    serveForm([score('Um', '10.00')]);
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Remover pergunta 1' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remover' }),
    );
    expect(screen.getByText('Nenhuma pergunta')).toBeInTheDocument();
    expect(summaryValue('Perguntas')).toHaveTextContent('0');
    expect(summaryValue('Nota total possível')).toHaveTextContent('0,0');
    expect(summaryValue('Respostas escritas')).toHaveTextContent('0');
  });

  // DEFEITO conhecido: o key do Editor muda ao gravar e a tela volta à 1ª pergunta. Trocar por it quando corrigir.
  it('salvar com sucesso mantém a pergunta aberta e mostra Tudo salvo', async () => {
    const user = userEvent.setup({ delay: null });
    serveStateful([score('Um', '10.00'), score('Dois', '10.00')]);
    renderPage();
    await user.click(await screen.findByRole('button', { name: /Pergunta 2/ }));
    await user.type(screen.getByLabelText('Pergunta 2 *'), ' extra');
    await user.click(screen.getByRole('button', { name: 'Salvar formulário' }));
    expect(await screen.findByText('Tudo salvo')).toBeInTheDocument();
    expect(screen.getByLabelText('Pergunta 2 *')).toHaveValue('Dois extra');
  });

  it('salvar com erro da API mostra o alerta e mantém as alterações não salvas', async () => {
    const user = userEvent.setup({ delay: null });
    serveForm([score('Um', '10.00')]);
    server.use(
      mswHttp.put('*/api/admin/editions/:editionId/final-form', () =>
        HttpResponse.json({ code: 'boom', message: 'Falhou.' }, { status: 500 }),
      ),
    );
    renderPage();
    await user.type(await screen.findByLabelText('Pergunta 1 *'), ' x');
    await user.click(screen.getByRole('button', { name: 'Salvar formulário' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Há alterações não salvas. Salve antes de publicar.')).toBeVisible();
    expect(screen.queryByText('Tudo salvo')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Pergunta 1 *')).toHaveValue('Um x');
  });

  it.each([
    ['10', '10,0'],
    ['10,5', '10,5'],
    ['10.5', '10,5'],
    ['abc', '0,0'],
    ['', '0,0'],
    ['-3', '0,0'],
    ['0', '0,0'],
    ['999', '999,0'],
    ['1000', '0,0'],
    ['1,234', '0,0'],
  ])('nota máxima %j soma %s', async (typed, expected) => {
    const user = userEvent.setup({ delay: null });
    serveForm([score('Um', '1.00')]);
    renderPage();
    const field = await screen.findByLabelText('Nota máxima *');
    await user.clear(field);
    if (typed) await user.type(field, typed);
    expect(summaryValue('Nota total possível')).toHaveTextContent(expected);
  });

  it('conceito e texto com nota preenchida não somam; trocar SCORE para TEXTO atualiza o resumo', async () => {
    const user = userEvent.setup({ delay: null });
    serveForm([score('Um', '4.00'), concept('Dois', '7.00'), text('Tres', '9.00')]);
    renderPage();
    await screen.findByLabelText('Pergunta 1 *');
    expect(summaryValue('Nota total possível')).toHaveTextContent('4,0');
    expect(summaryValue('Respostas escritas')).toHaveTextContent('2');
    await user.selectOptions(screen.getByLabelText('Tipo de resposta'), 'TEXT');
    expect(summaryValue('Nota total possível')).toHaveTextContent('0,0');
    expect(summaryValue('Respostas escritas')).toHaveTextContent('3');
  });

  it('com duas perguntas inválidas abre a 1ª; corrigida a 1ª, salvar abre a 3ª com o erro visível', async () => {
    const user = userEvent.setup({ delay: null });
    serveStateful([score('A', '10.00'), score('Ok', '10.00'), score('C', '10.00')]);
    renderPage();
    await user.clear(await screen.findByLabelText('Pergunta 1 *'));
    await user.click(screen.getByRole('button', { name: /Pergunta 3/ }));
    await user.clear(screen.getByLabelText('Pergunta 3 *'));
    await user.click(screen.getByRole('button', { name: /Pergunta 2/ }));
    await user.click(screen.getByRole('button', { name: 'Salvar formulário' }));
    // 1ª e 3ª inválidas: abre a 1ª
    expect(await screen.findByLabelText('Pergunta 1 *')).toBeInTheDocument();
    expect(screen.getByText('Informe o enunciado.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Pergunta 1 *'), 'corrigida');
    await user.click(screen.getByRole('button', { name: 'Salvar formulário' }));
    expect(await screen.findByLabelText('Pergunta 3 *')).toBeInTheDocument();
    expect(screen.getByText('Informe o enunciado.')).toBeInTheDocument();
    expect(screen.getAllByText('Informe o enunciado.')).toHaveLength(1);
  });

  it.each([
    ['fechada', false],
    ['publicada', true],
  ])(
    'formulário %s: campos travados, recolher e abrir funcionam, sem Salvar',
    async (_n, published) => {
      const user = userEvent.setup({ delay: null });
      if (!published) await closeEdition();
      else await closeEdition();
      serveForm([score('A', '10.00'), score('B', '10.00')], published);
      renderPage();
      expect(await screen.findByLabelText('Pergunta 1 *')).toBeDisabled();
      expect(screen.getByLabelText('Título')).toBeDisabled();
      expect(screen.getByLabelText('Tipo de resposta')).toBeDisabled();
      expect(screen.getByLabelText('Nota máxima *')).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Adicionar pergunta' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Remover pergunta 1' })).toBeDisabled();
      expect(screen.queryByRole('button', { name: 'Salvar formulário' })).not.toBeInTheDocument();
      expect(screen.getByText('Tudo salvo')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /Pergunta 2/ }));
      expect(screen.getByLabelText('Pergunta 2 *')).toBeDisabled();
      expect(screen.getByRole('button', { name: /Pergunta 1/ })).toHaveAttribute(
        'aria-expanded',
        'false',
      );
      if (published) {
        expect(
          screen.queryByRole('button', { name: 'Publicar formulário' }),
        ).not.toBeInTheDocument();
        expect(screen.getByText('Formulário publicado')).toBeInTheDocument();
      } else {
        expect(screen.getByRole('button', { name: 'Publicar formulário' })).toBeDisabled();
      }
    },
  );

  it('publicado em edição aberta: sem Publicar e com o aviso de publicado', async () => {
    serveForm([score('A', '10.00')], true);
    renderPage();
    expect(await screen.findByText('Formulário publicado')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publicar formulário' })).not.toBeInTheDocument();
  });

  it('Publicar fica desativado sem perguntas e com alterações não salvas', async () => {
    const user = userEvent.setup({ delay: null });
    renderPage();
    expect(await screen.findByRole('button', { name: 'Publicar formulário' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Adicionar pergunta' }));
    expect(screen.getByRole('button', { name: 'Publicar formulário' })).toBeDisabled();
  });

  it('Publicar desativado com alterações não salvas mesmo havendo perguntas salvas', async () => {
    const user = userEvent.setup({ delay: null });
    serveForm([score('A', '10.00')]);
    renderPage();
    expect(await screen.findByRole('button', { name: 'Publicar formulário' })).toBeEnabled();
    await user.type(screen.getByLabelText('Pergunta 1 *'), 'x');
    expect(screen.getByRole('button', { name: 'Publicar formulário' })).toBeDisabled();
  });

  it('o diálogo de publicar usa o singular com 1 pergunta', async () => {
    const user = userEvent.setup({ delay: null });
    serveForm([score('A', '2.50')]);
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Publicar formulário' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent(
      '1 pergunta, nota total possível 2,5.',
    );
  });

  it('botões recolhidos têm nome acessível com número, texto e tipo; ao abrir o foco vai ao enunciado', async () => {
    const user = userEvent.setup({ delay: null });
    serveForm([score('Um', '10.00'), text('Comentário livre')]);
    renderPage();
    const row = await screen.findByRole('button', { name: /Pergunta 2/ });
    expect(row).toHaveAccessibleName('Pergunta 2 Comentário livre Texto');
    await user.click(row);
    expect(screen.getByLabelText('Pergunta 2 *')).toHaveFocus();
  });

  it('enunciado com 60 caracteres não é cortado; com 61 recebe reticências', async () => {
    const sixty = 'a'.repeat(60);
    serveForm([score('x', '1.00'), score(sixty, '1.00'), score(`${sixty}b`, '1.00')]);
    renderPage();
    const exact = await screen.findByRole('button', { name: /Pergunta 2/ });
    expect(exact).toHaveTextContent(sixty);
    expect(exact.textContent).not.toContain('…');
    const long = screen.getByRole('button', { name: /Pergunta 3/ });
    expect(long.textContent).toContain(`${sixty}…`);
    expect(long.textContent).not.toContain('b');
  });

  it('enunciado só com espaços aparece como Sem texto', async () => {
    serveForm([score('x', '1.00'), score('     ', '1.00')]);
    renderPage();
    expect(await screen.findByRole('button', { name: /Pergunta 2/ })).toHaveTextContent(
      'Sem texto',
    );
  });

  it('enunciado com quebra de linha e <script> aparece como texto, sem executar', async () => {
    serveForm([
      score('x', '1.00'),
      score('linha1\nlinha2', '1.00'),
      score('<script>window.__xss = 1</script>', '1.00'),
    ]);
    renderPage();
    const multi = await screen.findByRole('button', { name: /Pergunta 2/ });
    expect(multi).toHaveTextContent(/linha1\s*linha2/);
    const script = screen.getByRole('button', { name: /Pergunta 3/ });
    expect(script).toHaveTextContent('<script>window.__xss = 1</script>');
    expect(script.querySelector('script')).toBeNull();
    expect((window as unknown as { __xss?: number }).__xss).toBeUndefined();
  });
});
