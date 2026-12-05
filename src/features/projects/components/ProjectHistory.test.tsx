import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http as mockHttp, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { formatDateAtTime } from '../lib/deliverables';
import { ProjectHistory } from './ProjectHistory';

function renderHistory() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <ProjectHistory projectId={70} />
    </QueryClientProvider>,
  );
}

const respond = (resolver: () => Response) =>
  server.use(mockHttp.get('*/api/projects/70/revisions', resolver));

describe('ProjectHistory', () => {
  it('mostra autor, data, campo, antes e depois', async () => {
    const at = '2026-10-22T16:00:00Z';
    respond(() =>
      HttpResponse.json([
        {
          id: 5,
          edited_by: { user_id: '42', name: 'Maria Souza' },
          created_at: at,
          changes: [
            { field: 'title', previous: 'Título antigo', current: 'Título novo' },
            { field: 'location', previous: '', current: 'Campus sede' },
          ],
        },
      ]),
    );
    renderHistory();

    const region = within(screen.getByRole('region', { name: 'Histórico de alterações' }));
    expect(await region.findByText('Maria Souza')).toBeInTheDocument();
    expect(region.getByText(formatDateAtTime(at))).toBeInTheDocument();
    expect(region.getByText('Título do projeto')).toBeInTheDocument();
    expect(region.getByText('Título antigo')).toBeInTheDocument();
    expect(region.getByText('Título novo')).toBeInTheDocument();
    expect(region.getByText('Local de aplicação')).toBeInTheDocument();
    expect(region.getByText('(em branco)')).toBeInTheDocument();
  });

  it('avisa quando não há alterações', async () => {
    respond(() => HttpResponse.json([]));
    renderHistory();

    expect(await screen.findByText('Nenhuma alteração registrada.')).toBeInTheDocument();
  });

  it('em caso de erro permite tentar de novo', async () => {
    respond(() => new HttpResponse(null, { status: 500 }));
    renderHistory();

    const retry = await screen.findByRole('button', { name: 'Tentar de novo' });
    respond(() => HttpResponse.json([]));
    await userEvent.click(retry);

    expect(await screen.findByText('Nenhuma alteração registrada.')).toBeInTheDocument();
  });
});
