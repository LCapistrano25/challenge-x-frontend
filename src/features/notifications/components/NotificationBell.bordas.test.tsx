import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http as mswHttp, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, simulateMicrosoftLogin, useAuth } from '@/features/auth';
import { server } from '@/mocks/server';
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

/** Lista fixa; `total` é o contador devolvido para "não lidas". */
function useList(
  results: ReturnType<typeof item>[],
  total = results.filter((n) => !n.read_at).length,
) {
  server.use(
    mswHttp.get('*/api/notifications', ({ request }) => {
      const unread = new URL(request.url).searchParams.get('unread') === 'true';
      const list = unread ? results.filter((n) => !n.read_at) : results;
      return HttpResponse.json({
        count: unread ? total : list.length,
        next: null,
        previous: null,
        results: list,
      });
    }),
  );
}

const Where = () => <p data-testid="where">{useLocation().pathname}</p>;
const Ready = ({ children }: { children: React.ReactNode }) =>
  useAuth().isLoading ? null : <>{children}</>;

async function renderBell() {
  await simulateMicrosoftLogin('academico@exemplo.com');
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter initialEntries={['/inicio']}>
          <Ready>
            <NotificationBell />
            <button type="button">Fora</button>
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

describe('NotificationBell — bordas', () => {
  it('"marcar como lida" com erro de rede mantém o aviso, o contador e o botão para tentar de novo', async () => {
    useList([item('1', null), item('2', null)]);
    let tentativas = 0;
    server.use(
      mswHttp.post('*/api/notifications/:id/read', () => {
        tentativas += 1;
        return HttpResponse.error();
      }),
    );
    const user = await renderBell();

    await user.click(await screen.findByRole('button', { name: 'Notificações, 2 não lidas' }));
    const mark = await screen.findByRole('button', { name: 'Marcar como lida: Aviso 1' });
    await user.click(mark);

    await waitFor(() => expect(tentativas).toBe(1));
    await waitFor(() => expect(mark).toBeEnabled());
    expect(screen.getByRole('button', { name: 'Notificações, 2 não lidas' })).toBeVisible();
    expect(screen.getByRole('region', { name: 'Notificações' })).toBeVisible();

    await user.click(mark);
    await waitFor(() => expect(tentativas).toBe(2));
  });

  it('"marcar como lida" recusada pela API (404) não zera o contador', async () => {
    useList([item('1', null)]);
    server.use(
      mswHttp.post('*/api/notifications/:id/read', () =>
        HttpResponse.json({ detail: 'Não encontrado.' }, { status: 404 }),
      ),
    );
    const user = await renderBell();

    await user.click(await screen.findByRole('button', { name: 'Notificações, 1 não lida' }));
    await user.click(await screen.findByRole('button', { name: 'Marcar como lida: Aviso 1' }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Marcar como lida: Aviso 1' })).toBeEnabled(),
    );
    expect(screen.getByRole('button', { name: 'Notificações, 1 não lida' })).toBeVisible();
  });

  it('contador acima de 99 mostra 99+ no selo e o número real no nome acessível', async () => {
    useList([item('1', null)], 120);
    await renderBell();

    const bell = await screen.findByRole('button', { name: 'Notificações, 120 não lidas' });
    expect(bell).toHaveTextContent('99+');
  });

  it('sem avisos não lidos o sino não mostra selo', async () => {
    useList([item('1', null, true)]);
    await renderBell();

    const bell = await screen.findByRole('button', { name: 'Notificações' });
    expect(bell).toHaveTextContent('');
  });

  it('se o contador falha, o sino continua e a lista abre', async () => {
    server.use(
      mswHttp.get('*/api/notifications', ({ request }) =>
        new URL(request.url).searchParams.get('unread') === 'true'
          ? HttpResponse.error()
          : HttpResponse.json({ count: 1, next: null, previous: null, results: [item('1', null)] }),
      ),
    );
    const user = await renderBell();

    await user.click(await screen.findByRole('button', { name: 'Notificações' }));
    expect(await screen.findByText('Mensagem 1')).toBeInTheDocument();
  });

  it('link perigoso, de outro perfil ou desconhecido vira texto, sem href', async () => {
    useList([
      item('1', 'javascript:alert(1)'),
      item('2', '//evil.example/equipes/4'),
      item('3', 'https://evil.example'),
      item('4', '/teacher/projects'),
      item('5', '/admin/editions/3'),
      item('6', '/equipes/4'),
    ]);
    const user = await renderBell();

    await user.click(await screen.findByRole('button', { name: /Notificações/ }));
    const panel = screen.getByRole('region', { name: 'Notificações' });
    expect(await within(panel).findByText('Aviso 6')).toBeInTheDocument();

    const links = within(panel).getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveTextContent('Aviso 6');
    expect(links[0]).toHaveAttribute('href', '/academico/equipe');
    expect(
      panel.querySelector('a[href*="javascript" i], a[href^="//"], a[href^="http"]'),
    ).toBeNull();
  });

  it('abre, percorre e segue o link só pelo teclado', async () => {
    useList([item('1', '/projects/26/scores')]);
    const user = await renderBell();

    const bell = await screen.findByRole('button', { name: /Notificações/ });
    bell.focus();
    await user.keyboard('{Enter}');
    expect(bell).toHaveAttribute('aria-expanded', 'true');

    const link = await screen.findByRole('link', { name: 'Aviso 1' });
    await user.tab();
    expect(link).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByTestId('where')).toHaveTextContent('/academico/notas');
    expect(screen.queryByRole('region', { name: 'Notificações' })).not.toBeInTheDocument();
  });

  it('clicar fora fecha a lista', async () => {
    useList([item('1', null)]);
    const user = await renderBell();

    await user.click(await screen.findByRole('button', { name: /Notificações/ }));
    expect(await screen.findByText('Mensagem 1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Fora' }));
    expect(screen.queryByRole('region', { name: 'Notificações' })).not.toBeInTheDocument();
  });
});
