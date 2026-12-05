import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { routes } from '@/app/router/routes';
import { server } from '@/mocks/server';
import { AuthProvider } from '@/features/auth';
import { fetchCurrentUser, login, simulateMicrosoftLogin } from '../api/auth.api';

const PENDING = 'aceite.pendente@exemplo.com';

function open(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return router;
}

const session = (body: Record<string, unknown>) =>
  http.get('*/api/auth/me', () =>
    HttpResponse.json({
      user_id: 1,
      name: 'Teste',
      email: 't@exemplo.com',
      profile_completed: true,
      terms_version: '1',
      terms_pending: false,
      ...body,
    }),
  );

const checkbox = () => screen.getByRole('checkbox', { name: /Aceito os/ });
const submit = () => screen.getByRole('button', { name: 'Aceitar e continuar' });

describe('aceite dos termos', () => {
  it('quem está com o aceite pendente é levado à tela antes da área do perfil', async () => {
    await simulateMicrosoftLogin(PENDING);
    const router = open('/academico');

    expect(await screen.findByRole('heading', { name: 'Aceite os termos' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/aceite');
    expect(screen.getByRole('link', { name: 'Termos de uso' })).toHaveAttribute('href', '/termos');
    expect(screen.getByRole('link', { name: 'Política de privacidade' })).toHaveAttribute(
      'href',
      '/privacidade',
    );
  });

  it('o primeiro acesso pendente tem prioridade', async () => {
    server.use(session({ role: 'STUDENT', profile_completed: false, terms_pending: true }));
    const router = open('/academico');

    await waitFor(() => expect(router.state.location.pathname).toBe('/cadastro'));
  });

  it('não envia sem marcar', async () => {
    const sent = vi.fn();
    server.use(
      http.post('*/api/auth/terms-acceptance', () => {
        sent();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await simulateMicrosoftLogin(PENDING);
    open('/aceite');

    fireEvent.click(await screen.findByRole('button', { name: 'Aceitar e continuar' }));

    expect(
      await screen.findByText('Você precisa aceitar os termos para continuar.'),
    ).toBeInTheDocument();
    expect(checkbox()).toHaveFocus();
    expect(sent).not.toHaveBeenCalled();
  });

  it('envia a versão da sessão e vai para a área do perfil', async () => {
    let body: unknown;
    server.use(
      // Só observa o corpo: sem resposta, o pedido segue para o mock padrão.
      http.post('*/api/auth/terms-acceptance', async ({ request }) => {
        body = await request.clone().json();
      }),
    );
    await simulateMicrosoftLogin(PENDING);
    const router = open('/aceite');

    await screen.findByRole('heading', { name: 'Aceite os termos' });
    fireEvent.click(checkbox());
    fireEvent.click(submit());

    await waitFor(() => expect(router.state.location.pathname).toBe('/academico'));
    expect(body).toEqual({ accepted_terms_version: '1' });
  });

  it('com a versão trocada, mostra a mensagem da API, relê a sessão e envia a nova', async () => {
    const message = 'Os termos mudaram. Recarregue a página e aceite a versão atual.';
    let version = '1';
    const bodies: unknown[] = [];
    server.use(
      http.get('*/api/auth/me', () =>
        HttpResponse.json({
          user_id: 1,
          name: 'Teste',
          email: 't@exemplo.com',
          role: 'TEACHER',
          profile_completed: true,
          terms_version: version,
          terms_pending: true,
        }),
      ),
      http.post('*/api/auth/terms-acceptance', async ({ request }) => {
        bodies.push(await request.json());
        version = '2';
        return HttpResponse.json(
          {
            error: {
              code: 'validation_error',
              message: 'Dados inválidos.',
              details: { accepted_terms_version: [message] },
            },
          },
          { status: 400 },
        );
      }),
    );
    open('/aceite');

    await screen.findByRole('heading', { name: 'Aceite os termos' });
    fireEvent.click(checkbox());
    fireEvent.click(submit());

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    await waitFor(() => expect(submit()).toBeEnabled());
    expect(checkbox()).not.toBeChecked();
    fireEvent.click(checkbox());
    fireEvent.click(submit());
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]).toEqual({ accepted_terms_version: '2' });
  });

  it('em falha do servidor mantém a marcação, não envia em dobro e deixa tentar de novo', async () => {
    let calls = 0;
    server.use(
      http.post('*/api/auth/terms-acceptance', () => {
        calls += 1;
        // Só a primeira falha; depois o pedido segue para o mock padrão.
        if (calls === 1) return HttpResponse.json({}, { status: 500 });
      }),
    );
    await simulateMicrosoftLogin(PENDING);
    const router = open('/aceite');

    await screen.findByRole('heading', { name: 'Aceite os termos' });
    fireEvent.click(checkbox());
    const button = submit();
    fireEvent.click(button);
    fireEvent.click(button);

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível salvar');
    expect(calls).toBe(1);
    expect(checkbox()).toBeChecked();
    expect(router.state.location.pathname).toBe('/aceite');

    fireEvent.click(submit());
    await waitFor(() => expect(router.state.location.pathname).toBe('/academico'));
  });

  it('professor pendente é barrado na própria área e volta para ela depois de aceitar', async () => {
    let pending = true;
    server.use(
      http.get('*/api/auth/me', () =>
        HttpResponse.json({
          user_id: 1,
          name: 'Teste',
          email: 't@exemplo.com',
          role: 'TEACHER',
          profile_completed: true,
          terms_version: '1',
          terms_pending: pending,
        }),
      ),
      http.post('*/api/auth/terms-acceptance', () => {
        pending = false;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const router = open('/professor/lideranca');

    await screen.findByRole('heading', { name: 'Aceite os termos' });
    fireEvent.click(checkbox());
    fireEvent.click(submit());

    await waitFor(() => expect(router.state.location.pathname).toBe('/professor'));
  });

  it.each([
    ['avaliador@exemplo.com', '/avaliador'],
    ['admin@exemplo.com', '/admin'],
  ])('%s nunca cai na tela de aceite', async (email, home) => {
    await login({ email, password: '123456' });
    const router = open('/aceite');

    await waitFor(() => expect(router.state.location.pathname).toBe(home));
  });

  it.each(['EXTERNAL_REVIEWER', 'ADMIN'])(
    'ignora a pendência enviada para o perfil %s',
    async (role) => {
      server.use(session({ role, terms_pending: true }));
      const router = open('/aceite');

      await waitFor(() => expect(router.state.location.pathname).not.toBe('/aceite'));
    },
  );

  it('quem não tem pendência não abre a tela', async () => {
    await simulateMicrosoftLogin('academico@exemplo.com');
    const router = open('/aceite');

    await waitFor(() => expect(router.state.location.pathname).toBe('/academico'));
  });

  it('sem sessão, leva ao login', async () => {
    const router = open('/aceite');

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });
});

describe('sair sem aceitar', () => {
  it('encerra a sessão e leva ao login, sem enviar o aceite', async () => {
    const sent = vi.fn();
    server.use(
      http.post('*/api/auth/terms-acceptance', () => {
        sent();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await simulateMicrosoftLogin(PENDING);
    const router = open('/aceite');

    fireEvent.click(await screen.findByRole('button', { name: 'Sair' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(await fetchCurrentUser()).toBeNull();
    expect(sent).not.toHaveBeenCalled();
  });

  it('avisa quando não consegue sair e continua na tela', async () => {
    server.use(http.post('*/api/auth/logout', () => new HttpResponse(null, { status: 500 })));
    await simulateMicrosoftLogin(PENDING);
    const router = open('/aceite');

    fireEvent.click(await screen.findByRole('button', { name: 'Sair' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível sair. Tente novamente.',
    );
    expect(router.state.location.pathname).toBe('/aceite');
    expect(screen.getByRole('button', { name: 'Sair' })).toBeEnabled();
  });
});
