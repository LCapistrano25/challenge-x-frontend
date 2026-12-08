import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { routes } from '@/app/router/routes';
import { AuthProvider } from '@/features/auth';
import styles from './LoginPage.module.css';

function renderCallback(url: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [url] });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

// LoginPage.card.test.ts confere o texto do CSS; aqui, que os seletores pegam o DOM real.
describe('retorno da Microsoft: seletores do cartão noite', () => {
  it('o spinner está no cartão e casa com o seletor que o clareia', () => {
    window.sessionStorage.setItem('challenge-x.microsoft-oauth-state', 'st-spinner');
    renderCallback('/auth/microsoft/callback?code=valid-student&state=st-spinner');

    const spinner = screen.getByText('Concluindo autenticação com a Microsoft…');
    expect(spinner.matches(`.${styles.card} [role='status'][aria-live]`)).toBe(true);
  });

  it('o Alert de erro não casa com o seletor de erro em <p> do cartão', async () => {
    renderCallback('/auth/microsoft/callback?error=access_denied');

    const alert = await screen.findByRole('alert');
    expect(alert.closest(`.${styles.card}`)).not.toBeNull();
    expect(alert.matches(`.${styles.card} p[role='alert']`)).toBe(false);
  });
});
