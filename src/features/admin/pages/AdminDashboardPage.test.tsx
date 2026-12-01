import { http as mswHttp, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { resetAdminEditionSelection } from '../hooks/useAdminEdition';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '@/features/auth';
import { http } from '@/shared/lib/http';
import {
  PageHeaderContentContext,
  PageHeaderSetterContext,
  type PageHeaderContent,
} from '@/shared/lib/page-header';
import { AdminDashboardPage } from './AdminDashboardPage';

function HeaderProbe({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<PageHeaderContent | null>(null);
  return (
    <PageHeaderSetterContext.Provider value={setContent}>
      <PageHeaderContentContext.Provider value={content}>
        <div data-testid="header-actions">{content?.actions}</div>
        {children}
      </PageHeaderContentContext.Provider>
    </PageHeaderSetterContext.Provider>
  );
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter>
          <HeaderProbe>
            <AdminDashboardPage />
          </HeaderProbe>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => resetAdminEditionSelection());

describe('AdminDashboardPage — painel administrativo (RF20)', () => {
  beforeEach(() =>
    http.post('/api/auth/sessions/password', { email: 'admin@exemplo.com', password: '123456' }),
  );

  it('abre na edição publicada, mesmo havendo uma mais nova em configuração', async () => {
    const edition = (id: number, year: number, status: string) => ({
      id,
      year,
      semester: 1,
      name: '',
      status,
    });
    server.use(
      mswHttp.get('*/api/admin/editions', () =>
        HttpResponse.json([edition(2, 2028, 'SETUP'), edition(1, 2027, 'PUBLISHED')]),
      ),
    );
    renderPage();

    expect(await screen.findByLabelText('Edição atual')).toHaveValue('1');
  });

  it('monta o painel com edições, etapas e equipes', async () => {
    renderPage();

    const teams = within(await screen.findByRole('region', { name: 'Equipes e projetos' }));
    expect(teams.getByRole('link', { name: 'Ver todas' })).toHaveAttribute(
      'href',
      '/admin/equipes',
    );
    const header = within(screen.getByTestId('header-actions'));
    expect(header.getByLabelText('Edição atual')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Olá/ })).not.toBeInTheDocument();
    expect(screen.getByText('Acadêmicos vinculados')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Gerenciar edição' })).toBeInTheDocument();
  });
});
