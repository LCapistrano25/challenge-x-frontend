import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http as mswHttp, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { TiebreakSection } from './TiebreakSection';

const CRITERIA = [
  { id: 21, name: 'Inovação', tiebreak_order: 1 },
  { id: 24, name: 'Impacto', tiebreak_order: 2 },
  { id: 25, name: 'Viabilidade', tiebreak_order: null },
];

const HISTORY = [
  {
    changed_by: { user_id: 1, name: 'Ana Admin' },
    created_at: '2026-10-22T16:00:00Z',
    previous: [{ id: 24, name: 'Impacto' }],
    current: [
      { id: 21, name: 'Inovação' },
      { id: 24, name: 'Impacto' },
    ],
  },
];

function useTiebreak(extra: { put?: () => Response | Promise<Response> } = {}) {
  const bodies: unknown[] = [];
  server.use(
    mswHttp.get('*/api/admin/editions/3/tiebreak', () =>
      HttpResponse.json({ criteria: CRITERIA, history: HISTORY }),
    ),
    mswHttp.put(
      '*/api/admin/editions/3/tiebreak',
      extra.put ??
        (async ({ request }) => {
          bodies.push(await request.json());
          return HttpResponse.json({
            criteria: CRITERIA,
            history: [],
            ranking_recalculated: false,
          });
        }),
    ),
  );
  return bodies;
}

function renderSection(closed = false) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <TiebreakSection editionId={3} closed={closed} />
    </QueryClientProvider>,
  );
  return userEvent.setup({ delay: null });
}

const names = () =>
  within(screen.getByRole('list', { name: 'Ordem do desempate' }))
    .getAllByRole('listitem')
    .map((item) => item.querySelector('[data-name]')?.textContent);

describe('TiebreakSection', () => {
  it('mostra a ordem atual, o aviso do Art. 24 e o histórico', async () => {
    useTiebreak();
    renderSection();

    await screen.findByRole('list', { name: 'Ordem do desempate' });
    expect(names()).toEqual(['Inovação', 'Impacto']);
    expect(
      screen.getByText('O regulamento (Art. 24) define o Critério 1 e depois o Critério 4.'),
    ).toBeInTheDocument();
    const history = screen.getByRole('list', { name: 'Histórico do desempate' });
    expect(within(history).getByText(/Ana Admin/)).toBeInTheDocument();
  });

  it('adiciona, reordena e remove com botões, e salva a ordem', async () => {
    const bodies = useTiebreak();
    const user = renderSection();
    await screen.findByRole('list', { name: 'Ordem do desempate' });

    await user.selectOptions(screen.getByLabelText('Adicionar critério'), 'Viabilidade');
    await user.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(names()).toEqual(['Inovação', 'Impacto', 'Viabilidade']);

    await user.click(screen.getByRole('button', { name: 'Subir Viabilidade' }));
    await user.click(screen.getByRole('button', { name: 'Descer Inovação' }));
    expect(names()).toEqual(['Viabilidade', 'Inovação', 'Impacto']);
    await user.click(screen.getByRole('button', { name: 'Remover Impacto' }));
    expect(names()).toEqual(['Viabilidade', 'Inovação']);

    await user.click(screen.getByRole('button', { name: 'Salvar desempate' }));
    await waitFor(() => expect(bodies).toEqual([{ criterion_ids: [25, 21] }]));
  });

  it('o primeiro não sobe e o último não desce', async () => {
    useTiebreak();
    renderSection();
    await screen.findByRole('list', { name: 'Ordem do desempate' });

    expect(screen.getByRole('button', { name: 'Subir Inovação' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Descer Impacto' })).toBeDisabled();
  });

  it('avisa para revisar os finalistas quando o ranking foi recalculado', async () => {
    useTiebreak({
      put: () => HttpResponse.json({ criteria: CRITERIA, history: [], ranking_recalculated: true }),
    });
    const user = renderSection();
    await screen.findByRole('list', { name: 'Ordem do desempate' });

    await user.click(screen.getByRole('button', { name: 'Remover Impacto' }));
    await user.click(screen.getByRole('button', { name: 'Salvar desempate' }));

    expect(
      await screen.findByText('Ranking recalculado. Revise os finalistas.'),
    ).toBeInTheDocument();
  });

  it('com o resultado homologado a tela passa para leitura', async () => {
    useTiebreak({
      put: () =>
        HttpResponse.json(
          {
            error: {
              code: 'results_already_approved',
              message: 'O resultado já foi homologado.',
              details: null,
            },
          },
          { status: 409 },
        ),
    });
    const user = renderSection();
    await screen.findByRole('list', { name: 'Ordem do desempate' });

    await user.click(screen.getByRole('button', { name: 'Remover Impacto' }));
    await user.click(screen.getByRole('button', { name: 'Salvar desempate' }));

    expect(await screen.findByText('O resultado já foi homologado.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Salvar desempate' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Subir|Descer|Remover/ })).not.toBeInTheDocument();
    expect(names()).toEqual(['Inovação', 'Impacto']);
  });

  it('edição encerrada abre em leitura', async () => {
    useTiebreak();
    renderSection(true);
    await screen.findByRole('list', { name: 'Ordem do desempate' });

    expect(screen.queryByRole('button', { name: 'Salvar desempate' })).not.toBeInTheDocument();
    expect(
      screen.getByText('A edição está encerrada e não pode ser alterada.'),
    ).toBeInTheDocument();
  });

  it('sem critério escolhido mostra o vazio', async () => {
    server.use(
      mswHttp.get('*/api/admin/editions/3/tiebreak', () =>
        HttpResponse.json({
          criteria: CRITERIA.map((c) => ({ ...c, tiebreak_order: null })),
          history: [],
        }),
      ),
    );
    renderSection();
    expect(await screen.findByText('Nenhum critério de desempate.')).toBeInTheDocument();
    expect(screen.getByText('Nenhuma mudança registrada.')).toBeInTheDocument();
  });

  it('mostra erro ao carregar', async () => {
    server.use(
      mswHttp.get('*/api/admin/editions/3/tiebreak', () =>
        HttpResponse.json(null, { status: 500 }),
      ),
    );
    renderSection();
    expect(await screen.findByText('Não foi possível carregar o desempate.')).toBeInTheDocument();
  });
});
