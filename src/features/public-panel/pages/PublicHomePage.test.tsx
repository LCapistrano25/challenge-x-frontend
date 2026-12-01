import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { routes } from '@/app/router/routes';
import { AuthProvider } from '@/features/auth';

function renderHome() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: ['/'] });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe('home pública', () => {
  it('deixa pular direto para o conteúdo pelo teclado', async () => {
    renderHome();

    const skip = await screen.findByRole('link', { name: 'Pular para o conteúdo' });
    expect(skip).toHaveAttribute('href', '#conteudo');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'conteudo');
  });

  it('usa o destaque da edição como título da página e diz para onde leva a lista', async () => {
    renderHome();

    expect(await screen.findByRole('heading', { level: 1, name: 'Desafio X' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver todos os projetos' })).toHaveAttribute(
      'href',
      '/projetos',
    );
  });
});
