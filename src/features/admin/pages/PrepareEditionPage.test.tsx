import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/features/auth';
import { http } from '@/shared/lib/http';
import {
  PageHeaderContentContext,
  PageHeaderSetterContext,
  type PageHeaderContent,
} from '@/shared/lib/page-header';
import { resetAdminEditionSelection } from '../hooks/useAdminEdition';
import { PrepareEditionPage } from './PrepareEditionPage';

function HeaderProbe({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<PageHeaderContent | null>(null);
  return (
    <PageHeaderSetterContext.Provider value={setContent}>
      <PageHeaderContentContext.Provider value={content}>
        {content && <h1>{content.title}</h1>}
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
        <MemoryRouter initialEntries={['/admin/preparar-edicao']}>
          <HeaderProbe>
            <Routes>
              <Route path="/admin/preparar-edicao" element={<PrepareEditionPage />} />
            </Routes>
          </HeaderProbe>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe('Preparar edição (administração)', () => {
  beforeEach(async () => {
    resetAdminEditionSelection();
    await http.post('/api/auth/sessions/password', {
      email: 'admin@exemplo.com',
      password: '123456',
    });
  });

  it('mostra o progresso, os grupos na ordem e o caminho para cada item', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { level: 1, name: 'Preparar edição' })).toBeVisible();
    expect(await screen.findByText('1 · Base da edição')).toBeInTheDocument();
    expect(screen.getByText('2 · Avaliação')).toBeInTheDocument();
    expect(screen.getByText('Depois de publicar · fase final')).toBeInTheDocument();
    expect(screen.getByText(/obrigatórios prontos/)).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Itens obrigatórios prontos' })).toBeVisible();

    const stages = screen.getByRole('link', { name: /: Etapas e prazos/ });
    expect(stages).toHaveAttribute('href', '/admin/etapas');
    expect(
      screen.getByRole('link', { name: 'Ver: Critérios por etapa' }).closest('li'),
    ).toHaveTextContent('Critérios por etapa');
  });

  it('lista o que impede a publicação e avisa o que congela', async () => {
    renderPage();

    const card = (await screen.findByText('Para publicar o edital')).closest('section')!;
    expect(within(card).getByText(/pendências obrigatórias|Tudo pronto/)).toBeInTheDocument();
    expect(within(card).getByText('O PDF do edital é enviado na hora de publicar.')).toBeVisible();
    expect(screen.getByText('Ao publicar, estes itens congelam')).toBeInTheDocument();
    // A fase final só libera depois da publicação.
    expect(screen.getAllByText('Libera após publicar')).toHaveLength(3);
  });
});
