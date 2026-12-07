import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http as mswHttp, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, simulateMicrosoftLogin, useAuth } from '@/features/auth';
import { server } from '@/mocks/server';
import { http } from '@/shared/lib/http';
import { NotificationBell } from './NotificationBell';

const item = (id: string, link: string | null, read = false) => ({
  id,
  type: 'EVALUATION',
  title: `Aviso ${id}`,
  message: `Mensagem ${id}`,
  link,
  read_at: read ? '2026-12-01T10:00:00Z' : null,
  created_at: '2026-12-01T09:00:00Z',
});

function useList(results: ReturnType<typeof item>[]) {
  const read: string[] = [];
  server.use(
    mswHttp.get('*/api/notifications', ({ request }) => {
      const unread = new URL(request.url).searchParams.get('unread') === 'true';
      const live = results.map((n) => (read.includes(n.id) ? item(n.id, n.link, true) : n));
      const list = unread ? live.filter((n) => !n.read_at) : live;
      return HttpResponse.json({ count: list.length, next: null, previous: null, results: list });
    }),
    mswHttp.post('*/api/notifications/:id/read', ({ params }) => {
      read.push(String(params.id));
      return HttpResponse.json(item(String(params.id), null, true));
    }),
  );
  return read;
}

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function Ready({ children }: { children: React.ReactNode }) {
  return useAuth().isLoading ? null : <>{children}</>;
}

async function renderBell(email?: string) {
  if (email?.startsWith('admin') || email?.startsWith('avaliador')) {
    await http.post('/api/auth/sessions/password', { email, password: '123456' });
  } else if (email) {
    await simulateMicrosoftLogin(email);
  }
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter initialEntries={['/inicio']}>
          <Ready>
            <NotificationBell />
            <Routes>
              <Route path="*" element={<Where />} />
            </Routes>
          </Ready>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
  return userEvent.setup({ delay: null });
}

describe('NotificationBell', () => {
  it.each([
    'academico@exemplo.com',
    'professor@exemplo.com',
    'avaliador@exemplo.com',
    'admin@exemplo.com',
  ])('aparece para %s', async (email) => {
    useList([]);
    await renderBell(email);
    expect(await screen.findByRole('button', { name: 'Notificações' })).toBeInTheDocument();
  });

  it('não aparece para visitante', async () => {
    useList([item('1', null)]);
    await renderBell();
    await screen.findByTestId('where');
    expect(screen.queryByRole('button', { name: /Notificações/ })).not.toBeInTheDocument();
  });

  it('mostra o contador de não lidas e lista os avisos', async () => {
    useList([item('1', null), item('2', null), item('3', null, true)]);
    const user = await renderBell('professor@exemplo.com');

    const bell = await screen.findByRole('button', { name: 'Notificações, 2 não lidas' });
    expect(bell).toHaveAttribute('aria-expanded', 'false');
    await user.click(bell);

    const panel = screen.getByRole('region', { name: 'Notificações' });
    expect(await within(panel).findAllByRole('listitem')).toHaveLength(3);
    expect(within(panel).getByText('Mensagem 1')).toBeInTheDocument();
  });

  it('marca como lida e atualiza o contador', async () => {
    const read = useList([item('1', null), item('2', null)]);
    const user = await renderBell('professor@exemplo.com');

    await user.click(await screen.findByRole('button', { name: 'Notificações, 2 não lidas' }));
    await user.click(await screen.findByRole('button', { name: 'Marcar como lida: Aviso 1' }));

    await waitFor(() => expect(read).toEqual(['1']));
    expect(await screen.findByRole('button', { name: 'Notificações, 1 não lida' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Marcar como lida: Aviso 1' })).toBeNull();
  });

  it('fecha com Esc e devolve o foco ao sino', async () => {
    useList([item('1', null)]);
    const user = await renderBell('professor@exemplo.com');

    const bell = await screen.findByRole('button', { name: /Notificações/ });
    await user.click(bell);
    expect(screen.getByRole('region', { name: 'Notificações' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: 'Notificações' })).not.toBeInTheDocument();
    expect(bell).toHaveFocus();
  });

  it('mostra o vazio e o erro', async () => {
    useList([]);
    const user = await renderBell('professor@exemplo.com');
    await user.click(await screen.findByRole('button', { name: 'Notificações' }));
    expect(await screen.findByText('Nenhum aviso por enquanto.')).toBeInTheDocument();
  });

  it('mostra erro ao carregar a lista', async () => {
    server.use(mswHttp.get('*/api/notifications', () => HttpResponse.json(null, { status: 500 })));
    const user = await renderBell('professor@exemplo.com');
    await user.click(await screen.findByRole('button', { name: /Notificações/ }));
    expect(await screen.findByText('Não foi possível carregar os avisos.')).toBeInTheDocument();
  });

  it.each([
    ['professor@exemplo.com', '/teacher/projects', '/professor'],
    ['professor@exemplo.com', '/equipes/4', '/professor/lideranca'],
    ['avaliador@exemplo.com', '/evaluator/finalists', '/avaliador'],
    ['admin@exemplo.com', '/admin/editions/3/evaluator-assignments', '/admin/distribuicao'],
    ['admin@exemplo.com', '/admin/editions/3', '/admin/edicoes/3'],
    ['admin@exemplo.com', '/support/tickets/8', '/admin/chamados'],
  ])('%s: o link %s abre %s', async (email, link, path) => {
    useList([item('1', link)]);
    const user = await renderBell(email);

    await user.click(await screen.findByRole('button', { name: /Notificações/ }));
    await user.click(await screen.findByRole('link', { name: 'Aviso 1' }));

    expect(screen.getByTestId('where')).toHaveTextContent(path);
    expect(screen.queryByRole('region', { name: 'Notificações' })).not.toBeInTheDocument();
  });

  it('link que o perfil não abre ou desconhecido não vira link', async () => {
    useList([item('1', '/algo/novo'), item('2', '/teacher/projects'), item('3', null)]);
    const user = await renderBell('avaliador@exemplo.com');

    await user.click(await screen.findByRole('button', { name: /Notificações/ }));
    expect(await screen.findByText('Aviso 2')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
