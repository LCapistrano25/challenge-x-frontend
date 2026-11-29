import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
          <HeaderProbe>
            <Routes>
              <Route path="/admin/avaliadores" element={<EvaluatorsPage />} />
              <Route path="/admin/avaliadores/novo" element={<EvaluatorInvitePage />} />
              <Route path="/admin/avaliadores/:linkId" element={<EvaluatorManagePage />} />
            </Routes>
          </HeaderProbe>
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
  it('lista convites e atribuições da edição', async () => {
    renderAt('/admin/avaliadores');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Avaliadores externos' }),
    ).toBeVisible();
    expect(await screen.findByText('Vinculados à edição')).toBeInTheDocument();
    expect(screen.getByText('Convites aceitos').nextElementSibling).toHaveTextContent('4');
    expect(screen.getByText('Convites pendentes').nextElementSibling).toHaveTextContent('4');
    expect(rowOf('Ana Ribeiro').getByText('Conecta · Apresentação')).toBeInTheDocument();
    expect(
      rowOf('Ana Ribeiro').getByRole('link', { name: 'Gerenciar Ana Ribeiro' }),
    ).toHaveAttribute('href', '/admin/avaliadores/601');
    expect(screen.getByText('1–5 de 8 avaliadores')).toBeInTheDocument();
    expect(screen.getByText('4 convites precisam de confirmação')).toBeInTheDocument();

    const user = userEvent.setup({ delay: null });
    await user.selectOptions(screen.getByLabelText('Filtrar por convite'), 'PENDING');
    const pending = rowOf('Elisa Nogueira');
    expect(pending.getByText('Aguardando confirmação')).toBeInTheDocument();
    await user.click(pending.getByRole('button', { name: 'Reenviar convite para Elisa Nogueira' }));
    await waitFor(async () => {
      const { data } = await http.get<{ id: number; invitation: { sent_at: string } }[]>(
        '/api/admin/editions/7/evaluators',
      );
      expect(data.find((item) => item.id === 605)!.invitation.sent_at).not.toBe(
        '2026-11-04T13:00:00Z',
      );
    });
  });

  it('estado vazio e vínculo de avaliador do catálogo', async () => {
    const user = userEvent.setup({ delay: null });
    renderAt('/admin/avaliadores');
    await user.selectOptions(await screen.findByLabelText('Edição atual'), '3');

    expect(await screen.findByText('Vincule os avaliadores da edição')).toBeInTheDocument();
    expect(screen.getByText('0 avaliadores vinculados • 0 convites enviados')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cadastrar avaliador externo' })).toHaveAttribute(
      'href',
      '/admin/avaliadores/novo',
    );

    await user.click(screen.getByRole('button', { name: 'Vincular avaliador existente' }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.click(await dialog.findByLabelText(/Isabela Torres/));
    await user.click(dialog.getByRole('button', { name: 'Vincular à edição' }));

    expect(await screen.findByText('Isabela Torres')).toBeInTheDocument();
    expect(rowOf('Isabela Torres').getByText('Pendente')).toBeInTheDocument();
  });

  it('atribuição só é liberada depois do aceite', async () => {
    renderAt('/admin/avaliadores/605');

    expect(await screen.findByText('Atribuições bloqueadas')).toBeInTheDocument();
    expect(screen.getByText(/depois que o avaliador aceitar o convite/)).toBeInTheDocument();
    expect(screen.getByLabelText('Adicionar equipe *')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Adicionar atribuição' })).toBeDisabled();
    expect(screen.getByText('Convite pendente')).toBeInTheDocument();
  });

  it('avaliador com convite aceito recebe equipe e etapa', async () => {
    const user = userEvent.setup({ delay: null });
    renderAt('/admin/avaliadores/601');

    expect(await screen.findByText('Convite aceito')).toBeInTheDocument();
    expect(screen.getByText(/Ana Ribeiro • Instituto Saúde Coletiva/)).toBeInTheDocument();
    expect(rowOf('Conecta').getByText('Apresentação')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Adicionar equipe *'), '81');
    await user.selectOptions(screen.getByLabelText('Etapa *'), '74');
    await user.click(screen.getByRole('button', { name: 'Adicionar atribuição' }));
    expect(
      screen.getByText('A equipe já está atribuída ao avaliador nesta etapa.'),
    ).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Adicionar equipe *'), '82');
    await user.selectOptions(screen.getByLabelText('Etapa *'), '73');
    await user.click(screen.getByRole('button', { name: 'Adicionar atribuição' }));
    expect(rowOf('Aurora').getByText('Entrega')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Salvar vínculos' }));

    expect(await screen.findByText('1–5 de 8 avaliadores')).toBeInTheDocument();
    expect(rowOf('Ana Ribeiro').getByText('Conecta · Apresentação +1')).toBeInTheDocument();
  });

  it('cadastro com convite valida os campos e envia o convite', async () => {
    const user = userEvent.setup({ delay: null });
    renderAt('/admin/avaliadores/novo');

    await user.click(await screen.findByRole('button', { name: 'Cadastrar e enviar convite' }));
    expect(screen.getByText('Informe o nome completo.')).toBeInTheDocument();
    expect(screen.getByText('Informe o e-mail.')).toBeInTheDocument();
    expect(screen.getByText('Selecione a área de atuação.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Nome completo *'), 'Laura Mendes');
    await user.type(screen.getByLabelText('E-mail *'), 'ana.ribeiro@saudecoletiva.org');
    expect(screen.getByText('Este avaliador já está vinculado à edição.')).toBeInTheDocument();
    await user.clear(screen.getByLabelText('E-mail *'));
    await user.type(screen.getByLabelText('E-mail *'), 'laura@ong.org');
    await user.type(screen.getByLabelText('Telefone'), '63999990000');
    expect(screen.getByLabelText('Telefone')).toHaveValue('(63) 99999-0000');
    await user.type(screen.getByLabelText('Instituição ou organização *'), 'ONG Cuidar');
    await user.selectOptions(screen.getByLabelText('Especialidade *'), 'Saúde coletiva');
    await user.click(screen.getByRole('button', { name: 'Cadastrar e enviar convite' }));

    expect(await screen.findByText('1–5 de 9 avaliadores')).toBeInTheDocument();
  });
});
