import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { http as mswHttp, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { server } from '@/mocks/server';
import { AuthProvider, simulateMicrosoftLogin } from '@/features/auth';
import { NAV_ITEMS } from '@/app/config/navigation';
import { routes } from './routes';

function renderAt(path: string) {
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

describe('rotas e layouts', () => {
  it('professor usa navegação híbrida no celular', () => {
    const mobileItems = NAV_ITEMS.TEACHER.filter((item) => item.mobileBar);

    expect(mobileItems.map((item) => item.to)).toEqual([
      '/professor',
      '/professor/integrantes',
      '/professor/lideranca',
    ]);
  });

  it.each(['/login', '/admin/login'])('%s usa o AuthLayout, sem sidebar', async (path) => {
    renderAt(path);

    expect(await screen.findByRole('link', { name: 'Desafio X' })).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });

  it('a tela de login aparece uma única vez (sem moldura duplicada)', async () => {
    renderAt('/login');

    expect(
      await screen.findByRole('heading', { name: 'Bem-vindo ao Desafio X' }),
    ).toBeInTheDocument();
    // Sem barra superior: a marca e a ajuda ficam dentro do próprio cartão.
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Precisa de ajuda?' })).toBeInTheDocument();
    expect(screen.getAllByRole('contentinfo')).toHaveLength(1);
  });

  it('o acesso administrativo mostra o título correto', async () => {
    renderAt('/admin/login');

    expect(
      await screen.findByRole('heading', { name: 'Acesso administrativo' }),
    ).toBeInTheDocument();
  });

  it('páginas públicas usam a navbar institucional para o visitante', async () => {
    renderAt('/acesso-negado');

    expect(await screen.findByRole('heading', { name: 'Acesso negado' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Navegação principal' })).toBeInTheDocument();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });

  it('/admin/distribuicao é só da administração: professor vai para o acesso negado', async () => {
    await simulateMicrosoftLogin('professor@exemplo.com');
    const router = renderAt('/admin/distribuicao');

    expect(await screen.findByRole('heading', { name: 'Acesso negado' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/acesso-negado');
  });

  it('"Meu perfil" fica no menu do aluno e abre a tela de perfil', async () => {
    expect(NAV_ITEMS.STUDENT.map((item) => item.to)).toContain('/academico/perfil');
    expect(NAV_ITEMS.TEACHER.map((item) => item.to)).not.toContain('/academico/perfil');
    await simulateMicrosoftLogin('academico@exemplo.com');
    renderAt('/academico/perfil');

    expect(await screen.findByLabelText('Sobre mim')).toBeInTheDocument();
  });

  it('endereço inexistente cai na página 404 dentro do layout público', async () => {
    renderAt('/nao-existe');

    expect(
      await screen.findByRole('heading', { name: 'Página não encontrada' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Navegação principal' })).toBeInTheDocument();
  });

  it('não oferece recuperação de senha, que ainda não existe na API', async () => {
    renderAt('/recuperar-senha');

    expect(
      await screen.findByRole('heading', { name: 'Página não encontrada' }),
    ).toBeInTheDocument();
  });

  describe('sessão restaurada pelo /me (profile_completed, #368)', () => {
    const me = (profileCompleted: boolean) =>
      server.use(
        mswHttp.get('*/api/auth/me', () =>
          HttpResponse.json({
            user_id: 7,
            name: 'Aluna Nova',
            email: 'aluna.nova@exemplo.com',
            role: 'STUDENT',
            profile_completed: profileCompleted,
          }),
        ),
      );

    it('perfil incompleto ao recarregar a página leva ao autocadastro', async () => {
      me(false);
      const router = renderAt('/academico');

      expect(await screen.findByRole('heading', { name: 'Preencher dados' })).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/cadastro');
    });

    it('perfil completo segue para a página pedida', async () => {
      me(true);
      const router = renderAt('/academico');

      expect(await screen.findByRole('heading', { level: 1, name: /^Olá/ })).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/academico');
    });
  });
});
