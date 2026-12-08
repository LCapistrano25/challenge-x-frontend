import { http as mswHttp, HttpResponse } from 'msw';
import { PUBLISHED_EDITION_ID } from '@/mocks/fixtures/evaluation-setup';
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
    expect(teams.getByRole('link', { name: /Ver todas/ })).toHaveAttribute(
      'href',
      '/admin/equipes',
    );
    const header = within(screen.getByTestId('header-actions'));
    expect(header.getByLabelText('Edição atual')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Olá/ })).not.toBeInTheDocument();
    expect(screen.getByText('Acadêmicos vinculados')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Gerenciar edição' })).toBeInTheDocument();
  });

  it('destaca o momento da edição com a linha do tempo das etapas', async () => {
    renderPage();

    const hero = within(await screen.findByRole('region', { name: 'Acontecendo agora' }));
    const phase = within(await hero.findByRole('listitem'));
    expect(phase.getByText('Entrega Preliminar')).toBeInTheDocument();
    expect(phase.getByText('01/04 a 20/04/2026')).toBeInTheDocument();
    // A etapa da edição publicada (mock) já terminou.
    expect(phase.getByText('Concluída')).toBeInTheDocument();
    expect(hero.getByRole('heading', { name: 'Momento final' })).toBeInTheDocument();
  });

  it('não troca a edição da administração sozinho', async () => {
    renderPage();

    await screen.findByText('Nenhuma equipe nesta edição.');
    expect(screen.getByLabelText('Edição atual')).toHaveValue(String(PUBLISHED_EDITION_ID));
    expect(window.sessionStorage.getItem('desafio-x:admin-edition')).toBeNull();
    // Sem equipes, nada a apontar.
    expect(screen.queryByRole('region', { name: 'Precisa de atenção' })).not.toBeInTheDocument();
  });

  it('resume os números e aponta as equipes que precisam de atenção', async () => {
    const team = (
      id: number,
      status: string,
      situation: string | null,
      member_count: number,
      project: boolean,
    ) => ({
      id,
      edition_id: PUBLISHED_EDITION_ID,
      name: `Equipe ${id}`,
      code: `EQ-${id}`,
      status,
      situation,
      member_count,
      project: project ? { id: id + 100, title: `Projeto ${id}` } : null,
    });
    const results = [
      team(1, 'ACTIVE', null, 3, true),
      team(2, 'ACTIVE', 'COMPLETE', 4, false),
      team(3, 'DISQUALIFIED', 'COMPLETE', 2, true),
    ];
    server.use(
      mswHttp.get('*/api/admin/teams', () =>
        HttpResponse.json({ count: results.length, next: null, previous: null, results }),
      ),
    );
    renderPage();

    const stats = within(await screen.findByRole('list', { name: 'Resumo da edição' }));
    const [teams, academics, projects] = stats.getAllByRole('listitem');
    expect(await within(teams!).findByText('3')).toBeInTheDocument();
    expect(within(teams!).getByText('Equipes')).toBeInTheDocument();
    expect(within(academics!).getByText('9')).toBeInTheDocument();
    expect(within(academics!).getByText('média de 3,0 por equipe')).toBeInTheDocument();
    expect(within(projects!).getByText('2')).toBeInTheDocument();
    expect(within(projects!).getByText('para 3 equipes')).toBeInTheDocument();

    const list = within(screen.getByRole('region', { name: 'Equipes e projetos' }));
    expect(list.getByText('Em formação')).toBeInTheDocument();
    expect(list.getByText('Completa')).toBeInTheDocument();
    expect(list.getByText('Desclassificada')).toBeInTheDocument();

    const attention = within(screen.getByRole('region', { name: 'Precisa de atenção' }));
    for (const title of [
      '1 equipe em formação',
      '1 equipe sem projeto',
      '1 equipe desclassificada',
    ]) {
      expect(attention.getByRole('link', { name: `Ver: ${title}` })).toHaveAttribute(
        'href',
        '/admin/equipes',
      );
    }
  });
});
