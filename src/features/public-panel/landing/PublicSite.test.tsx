import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { routes } from '@/app/router/routes';
import { AuthProvider, homePathFor, simulateMicrosoftLogin } from '@/features/auth';
import { server } from '@/mocks/server';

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
}

describe('PublicSite: acesso no menu e no rodapé', () => {
  it.each([
    ['visitante', null, 'Entrar', '/login'],
    ['cadastro pendente', 'novo.aluno@exemplo.com', 'Concluir cadastro', '/cadastro'],
    ['aceite pendente', 'aceite.pendente@exemplo.com', 'Aceitar os termos', '/aceite'],
  ])('%s: menu, gaveta e rodapé levam ao destino certo', async (_caso, email, label, href) => {
    if (email) await simulateMicrosoftLogin(email);
    renderAt('/termos');

    await screen.findByRole('heading', { level: 1, name: 'Termos de Uso' });
    const header = screen.getByRole('banner');
    expect(within(header).getByRole('link', { name: label })).toHaveAttribute('href', href);

    fireEvent.click(within(header).getByRole('button', { name: 'Abrir menu' }));
    const drawer = screen.getByRole('navigation', { name: 'Menu' });
    expect(within(drawer).getByRole('link', { name: label })).toHaveAttribute('href', href);

    const footer = screen.getByRole('navigation', { name: 'Navegação do rodapé' });
    expect(within(footer).getByRole('link', { name: label })).toHaveAttribute('href', href);

    if (email) expect(screen.queryByRole('link', { name: 'Entrar' })).not.toBeInTheDocument();
  });
});

describe('PublicSite: pendente em todas as rotas do Painel Público', () => {
  const pending = [
    ['aluno com cadastro pendente', 'novo.aluno@exemplo.com', 'Concluir cadastro', '/cadastro'],
    [
      'professor com cadastro pendente',
      'novo.professor@exemplo.com',
      'Concluir cadastro',
      '/cadastro',
    ],
    ['aluno com aceite pendente', 'aceite.pendente@exemplo.com', 'Aceitar os termos', '/aceite'],
  ] as const;
  const paths = ['/', '/projetos', '/projetos/40', '/acervo', '/privacidade', '/rota-inexistente'];
  const cases = pending.flatMap(([caso, email, label, href]) =>
    paths.map((path) => [caso, path, email, label, href] as const),
  );

  it.each(cases)(
    '%s em %s: nenhum Entrar nem link para /login',
    async (_c, path, email, label, href) => {
      await simulateMicrosoftLogin(email);
      renderAt(path);

      await screen.findByRole('heading', { level: 1 });
      const header = screen.getByRole('banner');
      // A 404 não é lazy: o h1 aparece antes de a sessão carregar, então espera o rótulo.
      expect(await within(header).findByRole('link', { name: label })).toHaveAttribute(
        'href',
        href,
      );
      const footer = screen.getByRole('navigation', { name: 'Navegação do rodapé' });
      expect(within(footer).getByRole('link', { name: label })).toHaveAttribute('href', href);

      fireEvent.click(within(header).getByRole('button', { name: 'Abrir menu' }));
      const drawer = screen.getByRole('navigation', { name: 'Menu' });
      expect(within(drawer).getByRole('link', { name: label })).toHaveAttribute('href', href);

      expect(screen.queryAllByRole('link', { name: /entrar/i })).toHaveLength(0);
      expect(document.querySelectorAll('a[href^="/login"]')).toHaveLength(0);
    },
  );
});

describe('PublicSite: cadastro e aceite pendentes ao mesmo tempo', () => {
  it.each(['STUDENT', 'TEACHER'] as const)(
    '%s: o cadastro vem primeiro, como em homePathFor',
    async (role) => {
      // SessionResponse da API (#368, #418): sem perfil e sem o aceite da versão atual.
      server.use(
        http.get('*/api/auth/me', () =>
          HttpResponse.json({
            id: '99',
            name: 'Duda Dupla',
            email: 'dupla@exemplo.com',
            role,
            profile_completed: false,
            terms_version: '1',
            terms_pending: true,
          }),
        ),
      );
      renderAt('/termos');

      const header = await screen.findByRole('banner');
      expect(
        await within(header).findByRole('link', { name: 'Concluir cadastro' }),
      ).toHaveAttribute('href', '/cadastro');
      const footer = screen.getByRole('navigation', { name: 'Navegação do rodapé' });
      expect(within(footer).getByRole('link', { name: 'Concluir cadastro' })).toHaveAttribute(
        'href',
        '/cadastro',
      );
      fireEvent.click(within(header).getByRole('button', { name: 'Abrir menu' }));
      const drawer = screen.getByRole('navigation', { name: 'Menu' });
      expect(within(drawer).getByRole('link', { name: 'Concluir cadastro' })).toHaveAttribute(
        'href',
        '/cadastro',
      );
      expect(screen.queryAllByRole('link', { name: /entrar|aceitar os termos/i })).toHaveLength(0);
      expect(
        homePathFor({
          id: '99',
          name: 'Duda Dupla',
          email: 'dupla@exemplo.com',
          role,
          profileComplete: false,
          termsPending: true,
        }),
      ).toBe('/cadastro');
    },
  );
});
