import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { AuthProvider, simulateMicrosoftLogin } from '@/features/auth';
import { http as api } from '@/shared/lib/http';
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

describe('"Meu perfil" é só do aluno', () => {
  it.each(['TEACHER', 'EXTERNAL_EVALUATOR', 'ADMIN'] as const)(
    '%s não tem "Meu perfil" no menu',
    (role) => {
      expect(NAV_ITEMS[role].map((item) => item.to)).not.toContain('/academico/perfil');
      expect(NAV_ITEMS[role].map((item) => item.label)).not.toContain('Meu perfil');
    },
  );

  it.each(['professor@exemplo.com', 'avaliador@exemplo.com', 'admin@exemplo.com'])(
    '%s que abre /academico/perfil vai para o acesso negado',
    async (email) => {
      // Professor entra pela Microsoft; avaliador externo e administrador, com senha.
      if (email.startsWith('professor')) await simulateMicrosoftLogin(email);
      else await api.post('/api/auth/sessions/password', { email, password: '123456' });
      const router = renderAt('/academico/perfil');

      expect(await screen.findByRole('heading', { name: 'Acesso negado' })).toBeInTheDocument();
      expect(screen.queryByLabelText('Sobre mim')).not.toBeInTheDocument();
      expect(router.state.location.pathname).not.toBe('/academico/perfil');
    },
  );
});
