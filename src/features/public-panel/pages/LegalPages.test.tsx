import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { routes } from '@/app/router/routes';
import { AuthProvider } from '@/features/auth';

function renderRoute(path: string) {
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

const TITULARES_URL =
  'https://titulares.becompliance.com/?client=df7dd655-de09-40e6-ac96-7064093c13cd&form=8aa1f500-922e-4081-8c5b-18be151e9282';

describe('páginas legais públicas', () => {
  it('publica os Termos de Uso em /termos, sem login', async () => {
    renderRoute('/termos');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Termos de Uso' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'DX-TERM-001 | Versão 1.0 | Submetida à aprovação da Reitoria em dezembro de 2026',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: '1. Definições' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: '25. Contatos' })).toBeInTheDocument();

    const profiles = screen.getByRole('table', { name: '4. Perfis de acesso' });
    expect(within(profiles).getByRole('columnheader', { name: 'Perfil' })).toHaveAttribute(
      'scope',
      'col',
    );
    expect(within(profiles).getByRole('cell', { name: 'Avaliador Externo' })).toBeInTheDocument();

    expect(
      screen.getByText('Cada acadêmico participa de uma única equipe por edição.').tagName,
    ).toBe('LI');
    expect(screen.getByRole('link', { name: TITULARES_URL })).toHaveAttribute(
      'href',
      TITULARES_URL,
    );
    expect(screen.queryByText(/Registro de aprovação/)).not.toBeInTheDocument();
    expect(screen.queryByText(/em construção/i)).not.toBeInTheDocument();
  });

  it('publica a Política de Privacidade em /privacidade, sem login', async () => {
    renderRoute('/privacidade');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Política de Privacidade' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'DX-PRIV-001 | Versão 1.0 | Submetida à aprovação da Reitoria em dezembro de 2026',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: '14. Cookies' })).toBeInTheDocument();

    const retention = screen.getByRole('table', { name: '9. Retenção e eliminação' });
    expect(
      within(retention).getByRole('columnheader', { name: 'Prazo de conservação' }),
    ).toBeInTheDocument();
    expect(
      within(retention).getByRole('cell', { name: 'Cópias de segurança' }),
    ).toBeInTheDocument();

    // Destaque em negrito no início do item, como no documento.
    expect(screen.getByText('Dentro da Instituição:').tagName).toBe('STRONG');
    expect(
      screen.getByRole('link', {
        name: 'https://to.catolica.edu.br/portal/conheca/institucional/documentos-institucionais/protecao-de-dados-pessoais-ubec/',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Registro de aprovação/)).not.toBeInTheDocument();
    expect(screen.queryByText(/em construção/i)).not.toBeInTheDocument();
  });
});
