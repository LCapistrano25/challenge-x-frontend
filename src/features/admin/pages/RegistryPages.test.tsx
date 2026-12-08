import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ReactNode } from 'react';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/features/auth';
import { http } from '@/shared/lib/http';
import {
  PageHeaderContentContext,
  PageHeaderSetterContext,
  type PageHeaderContent,
} from '@/shared/lib/page-header';
import { resetAdminEditionSelection } from '../hooks/useAdminEdition';
import { EvaluatorInvitePage } from './EvaluatorInvitePage';
import { EvaluatorManagePage } from './EvaluatorManagePage';
import { EvaluatorsPage } from './EvaluatorsPage';

function HeaderProbe({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<PageHeaderContent | null>(null);
  return (
    <PageHeaderSetterContext.Provider value={setContent}>
      <PageHeaderContentContext.Provider value={content}>
        {content && (
          <header>
            {content.eyebrow && <span>{content.eyebrow}</span>}
            <h1>{content.title}</h1>
            {content.actions}
          </header>
        )}
        {children}
      </PageHeaderContentContext.Provider>
    </PageHeaderSetterContext.Provider>
  );
}

function renderAt(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            {/* Como no AppLayout: o cabeçalho fica na rota de layout e enxerga os parâmetros da página. */}
            <Route
              element={
                <HeaderProbe>
                  <Outlet />
                </HeaderProbe>
              }
            >
              <Route path="/admin" element={<p>Início da administração</p>} />
              <Route path="/admin/avaliadores" element={<EvaluatorsPage />} />
              <Route path="/admin/avaliadores/novo" element={<EvaluatorInvitePage />} />
              <Route path="/admin/avaliadores/:linkId" element={<EvaluatorManagePage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

const rowOf = (text: string | RegExp) => within(screen.getAllByText(text)[0]!.closest('tr')!);
beforeEach(async () => {
  resetAdminEditionSelection();
  await http.post('/api/auth/sessions/password', {
    email: 'admin@exemplo.com',
    password: '123456',
  });
});

describe('Avaliadores externos', () => {
  it('lista os vínculos da edição e filtra pela busca', async () => {
    renderAt('/admin/avaliadores');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Avaliadores externos' }),
    ).toBeVisible();
    expect(await screen.findByText('1–5 de 8 avaliadores')).toBeInTheDocument();
    expect(rowOf('Ana Ribeiro').getByText('Todos os cursos')).toBeInTheDocument();
    expect(
      rowOf('Ana Ribeiro').getByRole('link', { name: 'Gerenciar Ana Ribeiro' }),
    ).toHaveAttribute('href', '/admin/avaliadores/601');

    const user = userEvent.setup({ delay: null });
    await user.type(screen.getByLabelText('Buscar'), 'elisa');
    expect(await screen.findByText('1–1 de 1 avaliador')).toBeInTheDocument();
  });

  it('estado vazio e vínculo de avaliador do catálogo', async () => {
    const user = userEvent.setup({ delay: null });
    renderAt('/admin/avaliadores');
    await user.selectOptions(await screen.findByLabelText('Edição atual'), '3');

    expect(await screen.findByText('Vincule os avaliadores da edição')).toBeInTheDocument();
    expect(screen.getByText('0 avaliadores vinculados')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cadastrar avaliador externo' })).toHaveAttribute(
      'href',
      '/admin/avaliadores/novo',
    );

    await user.click(screen.getByRole('button', { name: 'Vincular avaliador existente' }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.click(await dialog.findByLabelText(/Isabela Torres/));
    await user.click(dialog.getByRole('button', { name: 'Vincular à edição' }));

    expect(await screen.findByText('Isabela Torres')).toBeInTheDocument();
    expect(rowOf('Isabela Torres').getByText('Todos os cursos')).toBeInTheDocument();
  });

  it('altera a abrangência do vínculo', async () => {
    const user = userEvent.setup({ delay: null });
    renderAt('/admin/avaliadores/601');

    await user.selectOptions(await screen.findByLabelText('Abrangência'), '1');
    await user.click(screen.getByRole('button', { name: 'Salvar vínculo' }));

    expect(await screen.findByText('1–5 de 8 avaliadores')).toBeInTheDocument();
    expect(rowOf('Ana Ribeiro').getByText('Engenharia de Software')).toBeInTheDocument();
  });

  it('cadastra o avaliador e vincula à edição', async () => {
    const user = userEvent.setup({ delay: null });
    renderAt('/admin/avaliadores/novo');

    await user.click(await screen.findByRole('button', { name: 'Cadastrar avaliador' }));
    expect(screen.getByText('Informe o nome completo.')).toBeInTheDocument();
    expect(screen.getByText('Informe a senha inicial.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Nome completo *'), 'Laura Mendes');
    await user.type(screen.getByLabelText('E-mail *'), 'laura@ong.org');
    await user.type(screen.getByLabelText('Senha inicial *'), 'SenhaInicial#2026');
    await user.click(screen.getByRole('button', { name: 'Cadastrar avaliador' }));

    expect(await screen.findByText('1–5 de 9 avaliadores')).toBeInTheDocument();
  });

  it('trocar a edição ao gerenciar um avaliador volta para o início da administração', async () => {
    const user = userEvent.setup({ delay: null });
    renderAt('/admin/avaliadores/601');

    await screen.findByLabelText('Abrangência');
    await user.selectOptions(screen.getByLabelText('Edição atual'), '3');
    expect(await screen.findByText('Início da administração')).toBeInTheDocument();
  });

  it('trocar a edição no cadastro de avaliador não sai da página', async () => {
    const user = userEvent.setup({ delay: null });
    renderAt('/admin/avaliadores/novo');

    await user.selectOptions(await screen.findByLabelText('Edição atual'), '3');
    expect(screen.getByLabelText('Edição atual')).toHaveValue('3');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Cadastrar avaliador externo' }),
    ).toBeVisible();
    expect(screen.queryByText('Início da administração')).not.toBeInTheDocument();
  });
});
