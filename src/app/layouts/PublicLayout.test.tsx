import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { AuthProvider, simulateMicrosoftLogin } from '@/features/auth';
import { routes } from '../router/routes';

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

describe('PublicLayout', () => {
  // Os links dos termos no primeiro acesso abrem /termos e /privacidade em nova aba.
  it.each([
    ['cadastro pendente', 'novo.aluno@exemplo.com', '/termos', 'Termos de Uso'],
    ['aceite pendente', 'aceite.pendente@exemplo.com', '/privacidade', 'Política de Privacidade'],
  ])('logado com %s: sem a sidebar do perfil', async (_caso, email, path, title) => {
    await simulateMicrosoftLogin(email);
    renderAt(path);

    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: /^Atalhos/ })).not.toBeInTheDocument();
  });

  it('logado sem pendência: continua no layout do perfil, com a sidebar', async () => {
    await simulateMicrosoftLogin('academico@exemplo.com');
    renderAt('/termos');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Termos de Uso' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('complementary')).toBeInTheDocument();
  });
});
