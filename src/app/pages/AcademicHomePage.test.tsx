import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { server } from '@/mocks/server';
import { buildStudentDashboard } from '@/mocks/fixtures/academic-home';
import { buildReceivedInvitations } from '@/mocks/fixtures/teams';
import { PageHeaderProvider } from '../layouts/PageHeaderProvider';
import { usePageHeaderContent } from '../layouts/page-header-context';
import { AcademicHomePage } from './AcademicHomePage';

/** Mostra o título que a página envia ao cabeçalho do layout. */
function HeaderProbe() {
  const content = usePageHeaderContent();
  return content ? (
    <>
      <h1>{content.title}</h1>
      <p>{content.subtitle}</p>
    </>
  ) : null;
}

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: '1', name: 'João Silva', email: 'j@x.com', role: 'STUDENT' } }),
}));

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <PageHeaderProvider>
          <HeaderProbe />
          <AcademicHomePage />
        </PageHeaderProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return queryClient;
}

const projectsFail = () =>
  http.get('*/api/public/projects', () =>
    HttpResponse.json(
      { error: { code: 'server_error', message: 'Erro', details: null } },
      { status: 500 },
    ),
  );

describe('AcademicHomePage', () => {
  it('monta a home com os dados da API', async () => {
    renderPage();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Olá, João!' }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/^Equipe Aurora · Edição 2026/)).toBeInTheDocument();

    const stage = await screen.findByRole('region', { name: 'Etapa atual' });
    expect(within(stage).getByRole('link', { name: 'Ver meu projeto' })).toHaveAttribute(
      'href',
      '/academico/projeto',
    );

    expect(screen.getByText(/4 de 6 integrantes · 3 ações pendentes/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Gerenciar equipe' })).toHaveAttribute(
      'href',
      '/academico/equipe',
    );

    expect(screen.getByText('Líder')).toBeInTheDocument();
    expect(await screen.findByText('Marina Rocha')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Ver projeto Mente Saudável' })).toHaveAttribute(
      'href',
      '/projetos/41',
    );
    expect(screen.getByRole('list', { name: 'Cronograma da edição' })).toBeInTheDocument();
  });

  it('não repete o edital nem fala com o aluno como visitante', async () => {
    renderPage();

    expect(await screen.findByRole('link', { name: 'Baixar PDF' })).toBeInTheDocument();
    expect(screen.queryByText(/sem precisar de login/)).not.toBeInTheDocument();
    expect(screen.queryByText('Baixar edital em PDF')).not.toBeInTheDocument();
  });

  it('mostra os projetos recentes em carrossel, com o atalho para a vitrine', async () => {
    renderPage();
    const carousel = await screen.findByRole('list', { name: 'Projetos da edição' });
    const count = within(carousel).getAllByRole('article').length;
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(8);
    expect(within(carousel).getByRole('link', { name: /Ver mais projetos/ })).toHaveAttribute(
      'href',
      '/projetos',
    );
  });

  it('sem equipe: indicadores, primeiros passos, convites e caminho (Figma 551:11696)', async () => {
    server.use(
      http.get('*/api/me/dashboard', () =>
        HttpResponse.json({ ...buildStudentDashboard(), team: null, pending_actions: [] }),
      ),
      http.get('*/api/me/invitations', () => HttpResponse.json(buildReceivedInvitations())),
    );
    renderPage();

    const cards = await screen.findByRole('list', {
      name: 'Sua situação na formação de equipes',
    });
    expect(within(cards).getByText('Sem equipe')).toBeInTheDocument();
    expect(within(cards).getByText('5 dias')).toBeInTheDocument();
    expect(await within(cards).findByText('2')).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { name: 'Seu desafio começa com uma equipe' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Criar minha equipe' })).toHaveAttribute(
      'href',
      '/academico/equipe/buscar#criar-equipe',
    );
    expect(screen.getByRole('link', { name: 'Encontrar equipes' })).toHaveAttribute(
      'href',
      '/academico/equipe/buscar#equipes-com-vagas',
    );

    expect(await screen.findByText('Raízes do Futuro')).toBeInTheDocument();
    expect(screen.getByText('Líder · Agronomia e Engenharia de Software')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Aceitar convite da equipe Cidade em Rede' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('Sua solicitação para a equipe EcoLab está aguardando aprovação.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Seu caminho no Desafio X' })).toBeInTheDocument();

    // Sem equipe, a home não repete as seções de quem já participa de uma equipe.
    expect(screen.queryByRole('heading', { name: 'Projetos' })).not.toBeInTheDocument();
  });

  it('sem equipe: recusar um convite tira o cartão da lista', async () => {
    let invitations = buildReceivedInvitations();
    server.use(
      http.get('*/api/me/dashboard', () =>
        HttpResponse.json({ ...buildStudentDashboard(), team: null, pending_actions: [] }),
      ),
      http.get('*/api/me/invitations', () => HttpResponse.json(invitations)),
      http.post('*/api/invitations/:id/respond', ({ params }) => {
        const answered = invitations.find((i) => i.id === Number(params.id));
        invitations = invitations.filter((i) => i.id !== Number(params.id));
        return HttpResponse.json({ ...answered, status: 'DECLINED' });
      }),
    );
    const user = userEvent.setup();
    renderPage();

    await user.click(
      await screen.findByRole('button', { name: 'Recusar convite da equipe Cidade em Rede' }),
    );
    await waitFor(() => expect(screen.queryByText('Cidade em Rede')).not.toBeInTheDocument());
    expect(screen.getByText('Raízes do Futuro')).toBeInTheDocument();
  });

  it('avisa requisitos pendentes da formação (RF51)', async () => {
    server.use(
      http.get('*/api/me/dashboard', () =>
        HttpResponse.json({
          ...buildStudentDashboard(),
          incomplete_requirements: ['MIN_MEMBERS'],
        }),
      ),
    );
    renderPage();

    expect(await screen.findByText('Sua equipe ainda está incompleta.')).toBeInTheDocument();
  });

  it('avisa a equipe desclassificada e esconde o que depende dela estar ativa', async () => {
    const dashboard = buildStudentDashboard();
    server.use(
      http.get('*/api/me/dashboard', () =>
        HttpResponse.json({
          ...dashboard,
          team: {
            ...dashboard.team,
            status: 'DISQUALIFIED',
            disqualification_reason: 'Descumpriu o edital.',
          },
          incomplete_requirements: ['MIN_MEMBERS'],
        }),
      ),
    );
    renderPage();

    expect(await screen.findByText('Equipe desclassificada')).toBeInTheDocument();
    expect(screen.getByText(/Descumpriu o edital\./)).toBeInTheDocument();
    expect(screen.queryByText('Sua equipe ainda está incompleta.')).not.toBeInTheDocument();
    expect(screen.queryByText(/de 6 integrantes/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Ver meu projeto' })).not.toBeInTheDocument();
  });

  it('isola o erro de uma seção sem derrubar a página', async () => {
    server.use(projectsFail());
    renderPage();

    expect(await screen.findByText('Não foi possível carregar os projetos.')).toBeInTheDocument();
    expect(await screen.findByText('Situação da equipe')).toBeInTheDocument();
  });

  it('tenta de novo pelo botão do alerta', async () => {
    server.use(projectsFail());
    renderPage();

    await screen.findByText('Não foi possível carregar os projetos.');
    server.resetHandlers();
    await userEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByRole('list', { name: 'Projetos da edição' })).toBeInTheDocument();
  });

  it('mantém os dados em tela quando uma nova busca falha', async () => {
    const queryClient = renderPage();
    await screen.findByRole('list', { name: 'Projetos da edição' });

    server.use(projectsFail());
    await act(() => queryClient.refetchQueries());

    expect(screen.getByRole('list', { name: 'Projetos da edição' })).toBeInTheDocument();
    expect(screen.queryByText('Não foi possível carregar os projetos.')).not.toBeInTheDocument();
  });

  describe('prazos da etapa atual', () => {
    /** Só a etapa atual e, se houver, a seguinte; `teamEndsAt` é a prorrogação da equipe. */
    function useDeadlines(
      endsAt: string,
      teamEndsAt: string | null,
      withNext = true,
      phase: 'OPEN' | 'FINISHED' = 'OPEN',
    ) {
      const dashboard = buildStudentDashboard();
      const [, open, next] = dashboard.stages;
      const stages = [
        {
          ...open!,
          stage: { ...open!.stage, ends_at: endsAt, phase_status: phase },
          team_ends_at: teamEndsAt,
        },
        ...(withNext
          ? [
              {
                ...next!,
                stage: { ...next!.stage, ends_at: '2099-05-11T02:59:00Z' },
                team_ends_at: null,
              },
            ]
          : []),
      ];
      server.use(http.get('*/api/me/dashboard', () => HttpResponse.json({ ...dashboard, stages })));
    }

    // Relógio fixo às 12h de 19/03 em Brasília; só o Date é falso para o MSW seguir normal.
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-19T15:00:00Z') });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    const card = () => screen.findByRole('region', { name: 'Etapa atual' });

    it('mostra "Último dia" e o próximo prazo', async () => {
      useDeadlines('2027-03-20T02:59:00Z', null);
      renderPage();

      expect(await within(await card()).findByText('Último dia')).toBeInTheDocument();
      expect(
        within(await card()).getByText('Próximo prazo: Entrega preliminar até 10/05/2099'),
      ).toBeInTheDocument();
    });

    it('conta a prorrogação da equipe no selo e no prazo mostrado', async () => {
      // Passado o prazo geral, a API manda a etapa como FINISHED.
      useDeadlines('2027-03-10T02:59:00Z', '2027-03-20T02:59:00Z', true, 'FINISHED');
      renderPage();

      expect(await within(await card()).findByText('Último dia')).toBeInTheDocument();
      expect(within(await card()).getByText(/até 19\/03\/2027, 23:59/)).toBeInTheDocument();
    });

    it('com a prorrogação para outro dia, não é o último; sem próxima, sem a linha', async () => {
      useDeadlines('2027-03-20T02:59:00Z', '2027-03-25T02:59:00Z', false);
      renderPage();

      expect(await within(await card()).findByText(/até 24\/03\/2027/)).toBeInTheDocument();
      expect(within(await card()).queryByText('Último dia')).not.toBeInTheDocument();
      expect(within(await card()).queryByText(/Próximo prazo/)).not.toBeInTheDocument();
    });

    // Estado real da API: passado o prazo geral a etapa vem FINISHED, mesmo com a equipe prorrogada.
    it('mostra "Último dia" no dia da prorrogação, com o prazo geral já vencido', async () => {
      const dashboard = buildStudentDashboard();
      const [, open, next] = dashboard.stages;
      const stages = [
        {
          ...open!,
          stage: { ...open!.stage, ends_at: '2027-03-10T02:59:00Z', phase_status: 'FINISHED' },
          team_ends_at: '2027-03-20T02:59:00Z',
        },
        {
          ...next!,
          stage: { ...next!.stage, ends_at: '2099-05-11T02:59:00Z', phase_status: 'UPCOMING' },
          team_ends_at: null,
        },
      ];
      server.use(http.get('*/api/me/dashboard', () => HttpResponse.json({ ...dashboard, stages })));
      renderPage();

      // A linha do próximo prazo confirma que o painel já carregou.
      expect(await within(await card()).findByText(/Próximo prazo/)).toBeInTheDocument();
      expect(within(await card()).getByText('Último dia')).toBeInTheDocument();
    });
  });
});
