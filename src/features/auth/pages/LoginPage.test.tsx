import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { routes } from '@/app/router/routes';
import { server } from '@/mocks/server';
import { env } from '@/shared/config/env';
import { redirectTo } from '@/shared/lib/redirect';
import { AuthProvider } from '@/features/auth';
import { fetchCurrentUser } from '../api/auth.api';

vi.mock('@/shared/lib/redirect', () => ({ redirectTo: vi.fn() }));
vi.mock('@/shared/config/env', () => ({
  env: {
    apiUrl: 'http://localhost:8000',
    enableMocks: false,
    microsoftTenantId: 'tenant-123',
    microsoftClientId: 'client-456',
    microsoftRedirectUri: 'http://localhost:5173/auth/microsoft/callback',
  },
}));

function renderLogin(path = '/login') {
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

async function submitPasswordLogin(email: string, password = '123456') {
  fireEvent.click(await screen.findByRole('button', { name: 'Avaliador externo' }));
  fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
}

describe('LoginPage: aluno e professor só entram pela Microsoft', () => {
  it('a aba padrão oferece o login Microsoft, sem formulário de senha', async () => {
    renderLogin();

    expect(
      await screen.findByRole('button', { name: /Entrar com a Microsoft/ }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Senha')).not.toBeInTheDocument();
  });

  it('o botão leva ao fluxo OAuth do Microsoft Entra ID com state salvo', async () => {
    window.sessionStorage.clear();
    renderLogin();

    fireEvent.click(await screen.findByRole('button', { name: /Entrar com a Microsoft/ }));

    expect(redirectTo).toHaveBeenCalledTimes(1);
    const redirectedUrl = vi.mocked(redirectTo).mock.calls[0]?.[0];
    expect(redirectedUrl).toBeDefined();
    const targetUrl = new URL(redirectedUrl!);
    expect(targetUrl.origin).toBe('https://login.microsoftonline.com');
    expect(targetUrl.pathname).toBe('/tenant-123/oauth2/v2.0/authorize');
    expect(targetUrl.searchParams.get('client_id')).toBe('client-456');
    expect(targetUrl.searchParams.get('response_type')).toBe('code');
    expect(targetUrl.searchParams.get('redirect_uri')).toBe(
      'http://localhost:5173/auth/microsoft/callback',
    );
    expect(targetUrl.searchParams.get('state')).toBeTruthy();
    expect(window.sessionStorage.getItem('challenge-x.microsoft-oauth-state')).toBe(
      targetUrl.searchParams.get('state'),
    );
  });

  it('mostra erro claro quando o Entra ID não está configurado no frontend', async () => {
    const previousClient = env.microsoftClientId;
    (env as { microsoftClientId: string }).microsoftClientId = '';
    try {
      renderLogin();
      fireEvent.click(await screen.findByRole('button', { name: /Entrar com a Microsoft/ }));
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Login com a Microsoft não configurado',
      );
    } finally {
      (env as { microsoftClientId: string }).microsoftClientId = previousClient;
    }
  });

  it('mostra o motivo quando o back-end volta com ?error=', async () => {
    renderLogin('/login?error=microsoft_denied');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'O login com a Microsoft foi cancelado.',
    );
  });

  it('usa uma mensagem genérica para códigos de erro desconhecidos', async () => {
    renderLogin('/login?error=algo_novo');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível entrar com a Microsoft',
    );
  });

  it.each(['academico@exemplo.com', 'professor@exemplo.com'])(
    'recusa %s no login por senha',
    async (email) => {
      const router = renderLogin();

      await submitPasswordLogin(email);

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Alunos e professores entram com a conta Microsoft.',
      );
      expect(router.state.location.pathname).toBe('/login');
      expect(await fetchCurrentUser()).toBeNull();
    },
  );

  it('derruba a sessão se o back-end deixar aluno entrar por senha (defesa do front)', async () => {
    server.use(
      http.post('*/api/auth/sessions/password', () =>
        HttpResponse.json({ id: '1', name: 'Ana', email: 'a@a.com', role: 'STUDENT' }),
      ),
      http.post('*/api/auth/logout', () => new HttpResponse(null, { status: 204 })),
    );
    const router = renderLogin();

    await submitPasswordLogin('a@a.com');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Alunos e professores entram com a conta Microsoft.',
    );
    expect(router.state.location.pathname).toBe('/login');
  });
});

describe('LoginPage: senha para todos os perfis (homologação)', () => {
  const flag = env as { allowPasswordLoginForAllRoles?: boolean };
  beforeEach(() => {
    flag.allowPasswordLoginForAllRoles = true;
  });
  afterEach(() => {
    flag.allowPasswordLoginForAllRoles = false;
  });

  it('a aba de aluno ou professor mostra a Microsoft e o formulário de senha', async () => {
    renderLogin();

    expect(await screen.findByRole('button', { name: /Entrar com a Microsoft/ })).toBeVisible();
    expect(screen.getByLabelText('Senha')).toBeVisible();
  });

  it('o campo de senha se chama só "Senha", sem o nome do botão de visualizar', async () => {
    renderLogin();

    expect(await screen.findByLabelText('Senha')).toHaveAccessibleName('Senha');
    // O jsdom não soma o botão ao nome; o leitor de tela soma quando ele está dentro do label.
    expect(screen.getByText('Senha').closest('label')).not.toContainElement(
      screen.getByRole('button', { name: 'Visualizar senha' }),
    );
  });

  it('mantém a sessão do aluno que entra por senha', async () => {
    server.use(
      http.post('*/api/auth/sessions/password', () =>
        HttpResponse.json({ id: '1', name: 'Ana', email: 'a@a.com', role: 'STUDENT' }),
      ),
    );
    const router = renderLogin();

    fireEvent.change(await screen.findByLabelText('E-mail'), { target: { value: 'a@a.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() => expect(router.state.location.pathname).not.toBe('/login'));
    expect(screen.queryByText('Alunos e professores entram com a conta Microsoft.')).toBeNull();
  });
});

describe('LoginPage: avaliador externo', () => {
  it('entra por e-mail e senha e vai para a própria área', async () => {
    const router = renderLogin();

    await submitPasswordLogin('avaliador@exemplo.com');

    await waitFor(() => expect(router.state.location.pathname).toBe('/avaliador'), {
      timeout: 5000,
    });
  });

  it('mostra erro para senha incorreta', async () => {
    renderLogin();

    await submitPasswordLogin('avaliador@exemplo.com', 'errada');

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.');
  });

  it('com e-mail ou senha vazios avisa o que falta e não chama a API', async () => {
    const onLogin = vi.fn();
    server.use(
      http.post('*/api/auth/sessions/password', () => {
        onLogin();
        return HttpResponse.json({});
      }),
    );
    renderLogin();
    fireEvent.click(await screen.findByRole('button', { name: 'Avaliador externo' }));

    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Informe o e-mail e a senha.');

    fireEvent.change(screen.getByLabelText('E-mail'), {
      target: { value: 'avaliador@exemplo.com' },
    });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Informe a senha.');
    expect(onLogin).not.toHaveBeenCalled();
  });
});

describe('LoginPage: administrador', () => {
  it('admin entra pelo /admin/login', async () => {
    const router = renderLogin('/admin/login');

    fireEvent.change(await screen.findByLabelText('E-mail'), {
      target: { value: 'admin@exemplo.com' },
    });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin'));
  });

  it('avaliador não entra pelo /admin/login', async () => {
    renderLogin('/admin/login');

    fireEvent.change(await screen.findByLabelText('E-mail'), {
      target: { value: 'avaliador@exemplo.com' },
    });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Acesso administrativo não autorizado.',
    );
  });
});
