import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http as mswHttp, HttpResponse } from 'msw';
import { useState, type ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { server } from '@/mocks/server';
import { buildStudentDashboard } from '@/mocks/fixtures/academic-home';
import { http } from '@/shared/lib/http';
import {
  PageHeaderContentContext,
  PageHeaderSetterContext,
  type PageHeaderContent,
} from '@/shared/lib/page-header';
import { MyTeamPage } from './MyTeamPage';

const auth = vi.hoisted(() => ({ user: { id: '1', name: 'Ana Maria', role: 'STUDENT' } }));
vi.mock('@/features/auth', () => ({ useAuth: () => ({ user: auth.user }) }));

/** Faz o papel do cabeçalho do layout: mostra título e subtítulo definidos pela página. */
function HeaderProbe({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<PageHeaderContent | null>(null);
  return (
    <PageHeaderSetterContext.Provider value={setContent}>
      <PageHeaderContentContext.Provider value={content}>
        {content && <h1>{content.title}</h1>}
        {content?.subtitle && <p>{content.subtitle}</p>}
        {children}
      </PageHeaderContentContext.Provider>
    </PageHeaderSetterContext.Provider>
  );
}

/** Entra na sessão simulada com o login de cada cenário */
async function signIn(email: string, name: string) {
  auth.user = { id: 'x', name, role: 'STUDENT' };
  await http.post('/api/auth/sessions/password', { email, password: '123456' });
}

function renderPage(queries: { retry: number | false; retryDelay?: number } = { retry: false }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/academico/equipe']}>
        <HeaderProbe>
          <Routes>
            <Route path="/academico/equipe" element={<MyTeamPage />} />
            <Route path="/academico/equipe/buscar" element={<p>Encontre sua equipe</p>} />
          </Routes>
        </HeaderProbe>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const fact = (label: string) => screen.getByText(label).nextElementSibling?.textContent;
const memberRow = (name: string) => within(screen.getByRole('listitem', { name }));

describe('MyTeamPage — líder', () => {
  beforeEach(() => {
    auth.user = { id: '1', name: 'Ana Maria', role: 'STUDENT' };
  });

  it('busca o estudante pelo nome e convida pelo identificador', async () => {
    let body: unknown;
    const searched: string[] = [];
    server.use(
      mswHttp.get('*/api/teams/:teamId/invitable-students', ({ request }) => {
        searched.push(new URL(request.url).searchParams.get('search') ?? '');
        return HttpResponse.json({
          count: 1,
          next: null,
          previous: null,
          results: [{ id: 42, name: 'Maria Souza', course: { id: 1, name: 'Direito' } }],
        });
      }),
      mswHttp.post('*/api/teams/:teamId/invitations', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ id: 1 }, { status: 201 });
      }),
    );
    const user = userEvent.setup({ delay: null });
    renderPage();

    const search = await screen.findByLabelText('Buscar estudante pelo nome');
    await user.type(search, 'Ma');
    await user.type(search, 'ri');
    const invite = await screen.findByRole('button', { name: 'Convidar Maria Souza' });
    expect(screen.getByText('Direito')).toBeInTheDocument();
    // A API só aceita busca a partir de 3 caracteres.
    expect(searched).toEqual(['Mari']);

    await user.click(invite);
    await waitFor(() => expect(body).toEqual({ student_id: 42 }));
  });

  it('no limite de buscas (429) mostra texto claro e não repete a chamada', async () => {
    const searched: string[] = [];
    server.use(
      mswHttp.get('*/api/teams/:teamId/invitable-students', ({ request }) => {
        searched.push(new URL(request.url).searchParams.get('search') ?? '');
        return HttpResponse.json(
          { error: { code: 'throttled', message: 'Pedido foi suprimido.' } },
          { status: 429, headers: { 'Retry-After': '52' } },
        );
      }),
    );
    const user = userEvent.setup({ delay: null });
    // Mesmo padrão de produção (retry: 1), sem espera entre tentativas.
    renderPage({ retry: 1, retryDelay: 0 });

    await user.type(await screen.findByLabelText('Buscar estudante pelo nome'), 'Mar');

    expect(
      await screen.findByText('Muitas buscas seguidas. Aguarde um minuto e tente de novo.'),
    ).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(searched).toEqual(['Mar']);
  });

  it('mostra a gestão da equipe como no Figma', async () => {
    renderPage();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Minha equipe' }),
    ).toBeInTheDocument();
    // O subtítulo depende do papel, então só aparece depois que a equipe carrega.
    expect(
      await screen.findByText('Gerencie os integrantes, convites e informações da sua equipe.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Equipe Aurora' })).toBeInTheDocument();
    expect(screen.getByText('Você é líder')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Editar informações' })).toBeInTheDocument();
    expect(fact('Integrantes')).toBe('4 de 6 estudantes');
    expect(fact('Vagas disponíveis')).toBe('2 vagas');
    await waitFor(() => expect(fact('Pendências')).toBe('2 convites · 1 solicitação'));

    expect(memberRow('Ana Maria').getByText('Ana Maria (você)')).toBeInTheDocument();
    expect(memberRow('Ana Maria').getByText('Responsável')).toBeInTheDocument();
    // O contrato não prevê remover integrante nem cancelar convite.
    expect(screen.queryByRole('button', { name: /^Remover / })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Cancelar convite/ })).not.toBeInTheDocument();
    expect(screen.getByText('2 vagas disponíveis')).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: 'Pendências (3)' })).toBeInTheDocument();
    const luiza = memberRow('Luiza Costa');
    expect(luiza.getByText('Solicitação recebida')).toBeInTheDocument();
    expect(memberRow('Marina Rocha').getByText(/Aguardando resposta/)).toBeInTheDocument();
    expect(screen.getByText('DXA7K2')).toBeInTheDocument();
  });

  it('mostra a apresentação do aluno no pedido e nos integrantes, e nada quando vazia', async () => {
    renderPage();

    const luiza = await screen.findByRole('listitem', { name: 'Luiza Costa' });
    expect(within(luiza).getByText('Quero aprender a prototipar.')).toBeInTheDocument();
    expect(memberRow('Ana Maria').getByText('Lidero projetos de dados.')).toBeInTheDocument();
    expect(memberRow('José Ferreira').getByText(/Gosto de mapas\./)).toBeInTheDocument();
    expect(memberRow('João Silva').getByText('Engenharia de Software')).toBeInTheDocument();
    expect(screen.getByRole('listitem', { name: 'João Silva' })).toHaveTextContent(
      /^JSJoão SilvaEngenharia de SoftwareParticipante$/,
    );
  });

  it('"Editar informações" marca os cursos atuais e envia wanted_course_ids com o nome', async () => {
    let body: unknown;
    server.use(
      mswHttp.patch('*/api/teams/:teamId', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({});
      }),
    );
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Editar informações' }));
    const dialog = within(await screen.findByRole('dialog'));
    const group = within(dialog.getByRole('group', { name: 'Cursos que a equipe procura' }));
    expect(await group.findByRole('checkbox', { name: 'Sistemas de Informação' })).toBeChecked();
    expect(group.getByRole('checkbox', { name: 'Design Digital' })).not.toBeChecked();

    await user.click(group.getByRole('checkbox', { name: 'Design Digital' }));
    await user.click(dialog.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => expect(body).toEqual({ name: 'Equipe Aurora', wanted_course_ids: [3, 4] }));
  });

  it('aprova a solicitação e atualiza integrantes, vagas e pendências', async () => {
    const user = userEvent.setup();
    renderPage();

    const luiza = within(await screen.findByRole('listitem', { name: 'Luiza Costa' }));
    await user.click(luiza.getByRole('button', { name: 'Aprovar' }));

    await waitFor(() => expect(fact('Integrantes')).toBe('5 de 6 estudantes'));
    expect(fact('Vagas disponíveis')).toBe('1 vaga');
    expect(await screen.findByRole('heading', { name: 'Pendências (2)' })).toBeInTheDocument();
    expect(fact('Pendências')).toBe('2 convites');
  });

  it('envia convite por e-mail', async () => {
    const user = userEvent.setup();
    renderPage();

    const send = await screen.findByRole('button', { name: 'Enviar convite' });
    await user.click(send);
    expect(
      await screen.findByText('Informe o e-mail institucional do estudante.'),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText('E-mail institucional'), 'nova@universidade.edu.br');
    await user.click(send);
    expect(
      await screen.findByRole('listitem', { name: 'nova@universidade.edu.br' }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Pendências (4)' })).toBeInTheDocument();
  });

  it('não deixa o líder sair sem transferir a liderança', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Sair da equipe' }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText('Transfira a liderança antes de sair')).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Transferir liderança' }));

    const transfer = within(await screen.findByRole('dialog'));
    expect(transfer.getByRole('button', { name: 'Transferir' })).toBeDisabled();
    await user.selectOptions(
      transfer.getByLabelText('Novo líder'),
      'João Silva · Engenharia de Software',
    );
    await user.click(transfer.getByRole('button', { name: 'Transferir' }));

    // Após a transferência, a tela passa para a visão de participante.
    expect(await screen.findByText('Você é participante')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Editar informações' })).not.toBeInTheDocument();
    expect(fact('Liderança')).toBe('João Silva');
  });
});

describe('MyTeamPage — participante', () => {
  it('mostra os dados sem ações de gestão e permite sair após confirmar', async () => {
    const user = userEvent.setup();
    await signIn('participante@exemplo.com', 'João Silva');
    renderPage();

    expect(
      await screen.findByText('Consulte as informações e os integrantes da sua equipe.'),
    ).toBeInTheDocument();
    expect(await screen.findByText('Você é participante')).toBeInTheDocument();
    expect(fact('Liderança')).toBe('Ana Maria');
    expect(screen.getByText('4 integrantes')).toBeInTheDocument();
    expect(memberRow('João Silva').getByText('João Silva (você)')).toBeInTheDocument();
    expect(screen.getByText('Gestão exclusiva da liderança')).toBeInTheDocument();
    expect(screen.getByText('Equipe em formação')).toBeInTheDocument();

    // Cada ação só aparece para quem tem permissão.
    expect(screen.queryByRole('button', { name: 'Editar informações' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Remover/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Enviar convite' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Pendências/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Sair da equipe' }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.click(dialog.getByRole('button', { name: 'Sair da equipe' }));
    expect(await screen.findByText('Encontre sua equipe')).toBeInTheDocument();
  });
});

describe('MyTeamPage — sem líder', () => {
  it('mostra o aviso e registra a solicitação de liderança com justificativa', async () => {
    const user = userEvent.setup();
    await signIn('sem-lider@exemplo.com', 'João Silva');
    renderPage();

    expect(
      await screen.findByRole('heading', { name: 'Sua equipe está sem líder' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/O líder anterior saiu da equipe sem transferir a liderança/),
    ).toBeInTheDocument();
    expect(fact('Liderança')).toBe('Sem líder');
    expect(fact('Integrantes')).toBe('3 de 6 estudantes');
    expect(
      screen.getByText(
        'Enquanto a equipe estiver sem líder, a gestão de integrantes permanece indisponível.',
      ),
    ).toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: 'Solicitar liderança' }));
    const dialog = within(await screen.findByRole('dialog'));
    const submit = dialog.getByRole('button', { name: 'Enviar solicitação' });
    expect(submit).toBeDisabled();
    await user.type(dialog.getByLabelText('Justificativa *'), 'Quero conduzir as entregas.');
    await user.click(submit);

    expect(await screen.findByRole('button', { name: 'Solicitação enviada' })).toBeDisabled();
    expect(screen.getByText(/Aguardando a decisão de um professor/)).toBeInTheDocument();
  });
});

describe('MyTeamPage — mudancas-equipes', () => {
  it('exige confirmacao extra quando saida deixa equipe abaixo do minimo', async () => {
    const user = userEvent.setup({ delay: null });
    await signIn('participante@exemplo.com', 'João Silva');
    const seenConfirm: boolean[] = [];

    server.use(
      mswHttp.post('*/api/teams/:teamId/leave', async ({ request }) => {
        const body = (await request.json().catch(() => ({}))) as { confirm?: boolean };
        seenConfirm.push(Boolean(body.confirm));
        if (!body.confirm) {
          return HttpResponse.json(
            {
              error: {
                code: 'leave_below_minimum',
                message: 'Sua saída deixa a equipe com 2 de 3 integrantes. Confirme para sair.',
                details: {},
              },
            },
            { status: 409 },
          );
        }
        return new HttpResponse(null, { status: 204 });
      }),
    );

    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Sair da equipe' }));
    const first = within(await screen.findByRole('dialog'));
    await user.click(first.getByRole('button', { name: 'Sair da equipe' }));

    const second = within(await screen.findByRole('dialog'));
    expect(second.getByText('Equipe abaixo do mínimo')).toBeInTheDocument();
    expect(second.getByText(/2 de 3 integrantes/)).toBeInTheDocument();
    await user.click(second.getByRole('button', { name: 'Confirmar saída' }));

    expect(await screen.findByText('Encontre sua equipe')).toBeInTheDocument();
    expect(seenConfirm).toEqual([false, true]);
  });

  it('exibe prazo extra, mantem convites liberados e bloqueia saida quando formation_extended_until esta no futuro', async () => {
    auth.user = { id: '1', name: 'Ana Maria', role: 'STUDENT' };
    const dashboard = buildStudentDashboard();
    const closedStages = dashboard.stages.map((item, index) =>
      index === 0 ? { ...item, stage: { ...item.stage, phase_status: 'CLOSED' as const } } : item,
    );
    const future = new Date(Date.now() + 36 * 60 * 60 * 1000).toISOString();
    const extendedTeam = { ...dashboard.team!, formation_extended_until: future };

    server.use(
      mswHttp.get('*/api/me/dashboard', () =>
        HttpResponse.json({ ...dashboard, team: extendedTeam, stages: closedStages }),
      ),
      mswHttp.get('*/api/teams/:teamId', () => HttpResponse.json(extendedTeam)),
    );

    renderPage();

    expect((await screen.findAllByText(/Prazo extra até/)).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Enviar convite' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Sair da equipe' })).toBeDisabled();
  });

  it('avisa quando a equipe está abaixo do mínimo de integrantes', async () => {
    auth.user = { id: '1', name: 'Ana Maria', role: 'STUDENT' };
    const dashboard = buildStudentDashboard();
    server.use(
      mswHttp.get('*/api/me/dashboard', () =>
        HttpResponse.json({
          ...dashboard,
          min_members: 3,
          incomplete_requirements: ['MIN_MEMBERS'],
        }),
      ),
    );

    renderPage();

    const alert = await screen.findByText('Equipe abaixo do mínimo de integrantes');
    expect(alert.closest('[role]')).toHaveTextContent(/pelo menos 3 integrantes/);
  });

  it('sem pendência de integrantes, não mostra o aviso', async () => {
    auth.user = { id: '1', name: 'Ana Maria', role: 'STUDENT' };
    const dashboard = buildStudentDashboard();
    server.use(
      mswHttp.get('*/api/me/dashboard', () =>
        HttpResponse.json({ ...dashboard, incomplete_requirements: [] }),
      ),
    );

    renderPage();

    expect(await screen.findByRole('heading', { name: dashboard.team!.name })).toBeInTheDocument();
    expect(screen.queryByText('Equipe abaixo do mínimo de integrantes')).not.toBeInTheDocument();
  });
});

describe('MyTeamPage — equipe desclassificada', () => {
  it('avisa e não oferece ações de equipe', async () => {
    const dashboard = buildStudentDashboard();
    const team = {
      ...dashboard.team!,
      status: 'DISQUALIFIED',
      disqualification_reason: 'Descumpriu o edital.',
    };
    server.use(
      mswHttp.get('*/api/me/dashboard', () =>
        HttpResponse.json({ ...dashboard, team, is_leader: true }),
      ),
      mswHttp.get('*/api/teams/:teamId', () => HttpResponse.json(team)),
    );

    renderPage();

    expect(await screen.findByText('Equipe desclassificada')).toBeInTheDocument();
    expect(screen.getByText(/Descumpriu o edital\./)).toBeInTheDocument();
    expect(screen.queryByText(/A equipe pode ter até/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Editar|Transferir|Sair|Convidar/ }),
    ).not.toBeInTheDocument();
  });
});

describe('MyTeamPage — sem equipe', () => {
  it('oferece criar a equipe além de encontrar uma', async () => {
    await signIn('sem-equipe@exemplo.com', 'Sem Equipe');
    renderPage();

    expect(await screen.findByRole('link', { name: 'Criar equipe' })).toHaveAttribute(
      'href',
      '/academico/equipe/buscar#criar-equipe',
    );
    expect(screen.getByRole('link', { name: 'Encontrar equipe' })).toBeInTheDocument();
  });
});
