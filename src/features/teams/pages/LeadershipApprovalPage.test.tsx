import { http as mswHttp, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { simulateMicrosoftLogin } from '@/features/auth';
import {
  PageHeaderContentContext,
  PageHeaderSetterContext,
  type PageHeaderContent,
} from '@/shared/lib/page-header';
import { LeadershipApprovalPage } from './LeadershipApprovalPage';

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
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/professor/lideranca']}>
        <HeaderProbe>
          <LeadershipApprovalPage />
        </HeaderProbe>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const detail = () => within(screen.getByRole('region', { name: 'Detalhe da solicitação' }));

describe('LeadershipApprovalPage — professor', () => {
  beforeEach(async () => {
    await simulateMicrosoftLogin('professor@exemplo.com');
  });

  it('mostra o aviso, a lista de pendentes e o detalhe da solicitação', async () => {
    renderPage();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Aprovação de Liderança' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('3 solicitações pendentes de decisão nos cursos vinculados.'),
    ).toBeInTheDocument();

    const list = within(screen.getByRole('region', { name: 'Solicitações pendentes' }));
    expect(list.getByText('Solicitante: Lucas Matos')).toBeInTheDocument();
    expect(list.getByText('Solicitante: João Almeida')).toBeInTheDocument();

    // Projeto e curso vêm de /api/teacher/projects: a solicitação não os traz.
    expect(await detail().findByText('Equipe Aurora • Portal de Extensão')).toBeInTheDocument();
    expect(detail().getByText('Sistemas de Informação')).toBeInTheDocument();
    expect(detail().getByText('Sem líder ativo')).toBeInTheDocument();
    expect(screen.queryByText(/Abrir anexo|Motivo:/)).not.toBeInTheDocument();
    expect(detail().getByText('Justificativa do solicitante')).toBeInTheDocument();
  });

  it('aprova uma solicitação e mostra o resultado', async () => {
    renderPage();

    await screen.findByRole('region', { name: 'Detalhe da solicitação' });
    await userEvent.click(detail().getByRole('button', { name: 'Aprovar liderança' }));

    const dialog = within(screen.getByRole('dialog'));
    await userEvent.type(
      dialog.getByLabelText('Justificativa da decisão'),
      'Integrante ativo e com participação regular.',
    );
    await userEvent.click(dialog.getByRole('button', { name: 'Confirmar aprovação' }));

    expect(await screen.findByText(/Liderança aprovada com sucesso\./)).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Resultado da solicitação' })).getByText(
        'Novo líder',
      ),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByText('Exibindo 2 de 2 solicitações pendentes')).toBeInTheDocument(),
    );
  });

  it('mostra o pedido cancelado como encerrado, não como rejeitado', async () => {
    server.use(
      mswHttp.get('*/api/teacher/leadership-requests', () =>
        HttpResponse.json({
          count: 1,
          next: null,
          previous: null,
          results: [
            {
              id: 5,
              team: { id: 12, name: 'Equipe Aurora', code: 'DXA7K2' },
              requester: { user_id: '1', name: 'Lucas Matos' },
              justification: 'Quero assumir.',
              status: 'CANCELLED',
              teacher: null,
              decision_justification: 'Liderança definida pela coordenação.',
              created_at: '2026-10-08T09:10:00Z',
              decided_at: null,
            },
          ],
        }),
      ),
    );
    renderPage();

    const result = within(await screen.findByRole('region', { name: 'Resultado da solicitação' }));
    expect(result.getByText('Cancelada')).toBeInTheDocument();
    expect(result.getByText(/Liderança definida pela coordenação\./)).toBeInTheDocument();
    expect(screen.queryByText(/Rejeitada/)).not.toBeInTheDocument();
    expect(result.queryByRole('button', { name: /Aprovar|Rejeitar/ })).not.toBeInTheDocument();
  });
});

describe('LeadershipApprovalPage — coordenador do curso', () => {
  beforeEach(async () => {
    await simulateMicrosoftLogin('professor@exemplo.com');
  });

  const pending = (canDecide: boolean) => ({
    id: 5,
    team: { id: 12, name: 'Equipe Aurora', code: 'DXA7K2' },
    requester: { user_id: '1', name: 'Lucas Matos' },
    justification: 'Quero assumir.',
    status: 'PENDING',
    teacher: null,
    decision_justification: null,
    created_at: '2026-10-08T09:10:00Z',
    decided_at: null,
    can_decide: canDecide,
    coordinator_name: 'João Pereira',
  });
  const list = (canDecide: () => boolean) =>
    mswHttp.get('*/api/teacher/leadership-requests', () =>
      HttpResponse.json({ count: 1, next: null, previous: null, results: [pending(canDecide())] }),
    );
  const ONLY = 'Somente João Pereira, coordenador do curso, decide este pedido.';

  it('quem não decide vê o aviso no lugar dos botões', async () => {
    server.use(list(() => false));
    renderPage();

    await screen.findByRole('region', { name: 'Detalhe da solicitação' });
    expect(detail().getByText(ONLY)).toBeInTheDocument();
    expect(detail().queryByRole('button', { name: /Aprovar|Rejeitar/ })).not.toBeInTheDocument();
  });

  it('na recusa not_course_coordinator recarrega a lista', async () => {
    let canDecide = true;
    server.use(
      list(() => canDecide),
      mswHttp.post('*/api/leadership-requests/5/decide', () => {
        canDecide = false;
        return HttpResponse.json(
          { error: { code: 'not_course_coordinator', message: 'x', details: null } },
          { status: 403 },
        );
      }),
    );
    renderPage();

    await screen.findByRole('region', { name: 'Detalhe da solicitação' });
    await userEvent.click(detail().getByRole('button', { name: 'Aprovar liderança' }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.type(dialog.getByLabelText('Justificativa da decisão'), 'De acordo.');
    await userEvent.click(dialog.getByRole('button', { name: 'Confirmar aprovação' }));

    expect(await screen.findByText(ONLY)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(detail().queryByRole('button', { name: 'Aprovar liderança' })).not.toBeInTheDocument();
  });
});
