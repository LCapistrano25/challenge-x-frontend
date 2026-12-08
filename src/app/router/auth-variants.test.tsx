import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { AuthProvider, simulateMicrosoftLogin } from '@/features/auth';
import { routes } from './routes';

// O fundo noite é o único com o X estático de 320 px (NightBackdrop, aria-hidden).
const backdrop = () => document.querySelector('svg[width="320"]');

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

describe('fundo por grupo de rotas de acesso', () => {
  it.each(['/login', '/admin/login'])('%s usa o fundo noite, com main e rodapé', async (path) => {
    renderAt(path);

    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(backdrop()).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });

  it('o retorno /auth/microsoft/callback renderiza em noite sem quebrar', async () => {
    renderAt('/auth/microsoft/callback?error=access_denied');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'O login com a Microsoft foi cancelado.',
    );
    expect(backdrop()).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voltar para o login' })).toBeInTheDocument();
  });

  it('/cadastro (primeiro acesso) segue com a foto, sem o fundo noite', async () => {
    await simulateMicrosoftLogin('novo.aluno@exemplo.com');
    renderAt('/cadastro');

    expect(await screen.findByRole('heading', { name: 'Preencher dados' })).toBeInTheDocument();
    expect(backdrop()).not.toBeInTheDocument();
    expect(screen.getByRole('banner')).toBeInTheDocument();
  });

  it('/aceite (termos) segue com a foto, sem o fundo noite', async () => {
    await simulateMicrosoftLogin('aceite.pendente@exemplo.com');
    renderAt('/aceite');

    expect(await screen.findByRole('heading', { name: 'Aceite os termos' })).toBeInTheDocument();
    expect(backdrop()).not.toBeInTheDocument();
    expect(screen.getByRole('banner')).toBeInTheDocument();
  });
});
