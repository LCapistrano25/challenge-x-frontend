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

function useTiebreak(put: () => Response | Promise<Response>, bodies: unknown[] = []) {
  server.use(
    mswHttp.get('*/api/admin/editions/3/tiebreak', () =>
      HttpResponse.json({ criteria: CRITERIA, history: HISTORY }),
    ),
    mswHttp.put('*/api/admin/editions/3/tiebreak', async ({ request }) => {
      bodies.push(await request.json());
      return put();
    }),
  );
  return bodies;
}

function renderSection() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <TiebreakSection editionId={3} closed={false} />
    </QueryClientProvider>,
  );
  return userEvent.setup({ delay: null });
}

const apiError = (status: number, code: string, message: string) =>
  HttpResponse.json({ error: { code, message, details: null } }, { status });

describe('TiebreakSection — bordas', () => {
  it('remover todos os critérios e salvar envia a lista vazia', async () => {
    const bodies = useTiebreak(() =>
      HttpResponse.json({ criteria: CRITERIA, history: [], ranking_recalculated: false }),
    );
    const user = renderSection();
    await screen.findByRole('list', { name: 'Ordem do desempate' });

    await user.click(screen.getByRole('button', { name: 'Remover Inovação' }));
    await user.click(screen.getByRole('button', { name: 'Remover Impacto' }));
    expect(screen.getByText('Nenhum critério de desempate.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Salvar desempate' }));

    await waitFor(() => expect(bodies).toEqual([{ criterion_ids: [] }]));
  });

  it('desfazer a alteração desliga o botão de salvar', async () => {
    useTiebreak(() => HttpResponse.json({}));
    const user = renderSection();
    await screen.findByRole('list', { name: 'Ordem do desempate' });
    const salvar = screen.getByRole('button', { name: 'Salvar desempate' });
    expect(salvar).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Descer Inovação' }));
    expect(salvar).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Descer Impacto' }));
    expect(salvar).toBeDisabled();
  });

  it('edição encerrada (409) passa para leitura e mantém o histórico', async () => {
    useTiebreak(() => apiError(409, 'edition_closed', 'A edição está encerrada.'));
    const user = renderSection();
    await screen.findByRole('list', { name: 'Ordem do desempate' });

    await user.click(screen.getByRole('button', { name: 'Remover Impacto' }));
    await user.click(screen.getByRole('button', { name: 'Salvar desempate' }));

    expect(
      await screen.findByText('A edição está encerrada e não pode ser alterada.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Salvar desempate' })).not.toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Histórico do desempate' })).toBeInTheDocument();
  });

  it.each([
    [400, 'validation_error', 'Critério de outra edição.'],
    [403, 'forbidden', 'Sem permissão.'],
  ])(
    'erro %i ao salvar mostra a mensagem, mantém a edição aberta e a ordem escolhida',
    async (status, code, message) => {
      useTiebreak(() => apiError(status, code, message));
      const user = renderSection();
      await screen.findByRole('list', { name: 'Ordem do desempate' });

      await user.click(screen.getByRole('button', { name: 'Remover Impacto' }));
      await user.click(screen.getByRole('button', { name: 'Salvar desempate' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(screen.getByRole('button', { name: 'Salvar desempate' })).toBeEnabled();
      expect(
        screen.queryByText('Ranking recalculado. Revise os finalistas.'),
      ).not.toBeInTheDocument();
    },
  );

  it('erro de rede ao salvar mostra aviso e não zera a ordem escolhida', async () => {
    useTiebreak(() => HttpResponse.error());
    const user = renderSection();
    await screen.findByRole('list', { name: 'Ordem do desempate' });

    await user.click(screen.getByRole('button', { name: 'Remover Impacto' }));
    await user.click(screen.getByRole('button', { name: 'Salvar desempate' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(
      within(screen.getByRole('list', { name: 'Ordem do desempate' })).getAllByRole('listitem'),
    ).toHaveLength(1);
  });
});
