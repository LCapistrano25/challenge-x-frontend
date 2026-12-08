import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { AuthLayout } from './AuthLayout';

vi.mock('./NightBackdrop', () => ({ NightBackdrop: () => <div data-testid="fundo-noite" /> }));

function renderLayout(props: Parameters<typeof AuthLayout>[0]) {
  const router = createMemoryRouter(
    [{ element: <AuthLayout {...props} />, children: [{ path: '/', element: <p>conteúdo</p> }] }],
    { initialEntries: ['/'] },
  );
  render(<RouterProvider router={router} />);
}

describe('AuthLayout', () => {
  it('variant="night" mostra o fundo noite e mantém main, rodapé e o conteúdo', () => {
    renderLayout({ variant: 'night', showHeader: false });

    expect(screen.getByTestId('fundo-noite')).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveTextContent('conteúdo');
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
  });

  it('variant="night" com cabeçalho mantém o banner e a ajuda', () => {
    renderLayout({ variant: 'night' });

    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Precisa de ajuda?' })).toBeInTheDocument();
  });

  it.each(['photo', 'plain'] as const)('variant="%s" não carrega o fundo noite', (variant) => {
    renderLayout({ variant });

    expect(screen.queryByTestId('fundo-noite')).not.toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });

  it('sem variant (padrão plain) não carrega o fundo noite', () => {
    renderLayout({});

    expect(screen.queryByTestId('fundo-noite')).not.toBeInTheDocument();
  });
});
