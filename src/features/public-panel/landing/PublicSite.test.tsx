import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { routes } from '@/app/router/routes';
import { AuthProvider, simulateMicrosoftLogin } from '@/features/auth';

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
