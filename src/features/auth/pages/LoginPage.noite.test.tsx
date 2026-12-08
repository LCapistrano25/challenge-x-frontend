import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { routes } from '@/app/router/routes';
import { AuthProvider } from '@/features/auth';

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
}

describe('LoginPage em tema noite: nomes acessíveis e troca de modo', () => {
  it('modo aluno ou professor: Microsoft e Avaliador externo, com o título da marca', async () => {
    renderLogin();

    expect(
      await screen.findByRole('button', { name: /Entrar com a Microsoft/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Avaliador externo' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Bem-vindo ao Desafio X' })).toBeVisible();
  });

  it('a troca de modo alterna o rótulo entre Avaliador externo e Aluno ou professor', async () => {
    renderLogin();

    fireEvent.click(await screen.findByRole('button', { name: 'Avaliador externo' }));
    expect(screen.getByRole('button', { name: 'Aluno ou professor' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Avaliador externo' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('E-mail')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Lembrar de mim' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Aluno ou professor' }));
    expect(screen.getByRole('button', { name: 'Avaliador externo' })).toBeInTheDocument();
  });

  it('o acesso administrativo não oferece a troca de modo', async () => {
    renderLogin('/admin/login');

    expect(await screen.findByRole('heading', { name: 'Acesso administrativo' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Avaliador externo' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Aluno ou professor' })).not.toBeInTheDocument();
  });

  it('sem WebGL (jsdom) a página segue utilizável, com o X estático e sem cena', async () => {
    renderLogin();

    expect(await screen.findByRole('button', { name: /Entrar com a Microsoft/ })).toBeEnabled();
    expect(document.querySelector('svg[width="320"]')).toBeInTheDocument();
    expect(document.querySelector('canvas')).toBeNull();
  });
});
