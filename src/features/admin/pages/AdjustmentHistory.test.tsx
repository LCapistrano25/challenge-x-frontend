import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http as mswHttp, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/features/auth';
import { server } from '@/mocks/server';
import { http } from '@/shared/lib/http';
import { resetAdminEditionSelection, selectAdminEdition } from '../hooks/useAdminEdition';
import { endOfDayIso } from '../lib/dates';
import { AdminTeamDetailPage } from './AdminTeamDetailPage';
import { StageFormPage } from './StageFormPage';

function renderAt(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/admin/etapas/:stageId" element={<StageFormPage />} />
            <Route path="/admin/equipes/:teamId" element={<AdminTeamDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
  return userEvent.setup({ delay: null });
}

const STAGE = {
  id: 31,
  edition_id: 3,
  order: 1,
  name: 'Entrega Preliminar',
  kind: 'SUBMISSION',
  starts_at: '2030-04-01T03:00:00Z',
  ends_at: endOfDayIso('2030-04-20'),
  evaluation_ends_at: endOfDayIso('2030-04-27'),
  scored: true,
  max_score: '10.00',
  min_evaluations: 1,
  submission_fields: [],
  videos: [],
};

function useTeam(extra: object = {}) {
  server.use(
    mswHttp.get('*/api/teams/9', () =>
      HttpResponse.json({
        id: 9,
        name: 'Delta',
        code: 'D1',
        status: 'ACTIVE',
        members: [],
        disqualification_reason: null,
        ...extra,
      }),
    ),
    mswHttp.get('*/api/teams/9/project', () =>
      HttpResponse.json({ id: 55, title: 'Projeto Delta', category: null, challenge: null }),
    ),
    mswHttp.get('*/api/projects/55/deliverables', () =>
      HttpResponse.json([{ stage: STAGE, fields: [], status: 'SUBMITTED', versions: [] }]),
    ),
  );
}

const EVALUATION = {
  id: 201,
  stage: { id: 31, name: 'Entrega Preliminar' },
  teacher: { user_id: 42, name: 'Maria Souza' },
  finalized_at: '2030-04-25T18:00:00Z',
  items: [
    { stage_criterion_id: 51, criterion_name: 'Inovação', points: '8.00', max_score: '10.00' },
    { stage_criterion_id: 52, criterion_name: 'Impacto', points: '5.50', max_score: '10.00' },
  ],
};

const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('Retificação de nota e histórico de ajustes', () => {
  beforeEach(async () => {
    resetAdminEditionSelection();
    await http.post('/api/auth/sessions/password', {
      email: 'admin@exemplo.com',
      password: '123456',
    });
  });

  it('mostra quem desclassificou a equipe', async () => {
    useTeam({
      status: 'DISQUALIFIED',
      disqualified_at: '2026-09-10T15:00:00Z',
      disqualified_by: 1,
      disqualified_by_name: 'Ana Admin',
    });
    renderAt('/admin/equipes/9');

    expect(
      await screen.findByText('Desclassificada em 10/09/2026 por Ana Admin.'),
    ).toBeInTheDocument();
  });

  it('mostra o parecer final da banca com o nome do avaliador', async () => {
    useTeam();
    server.use(
      mswHttp.get('*/api/projects/55/final-feedback', () =>
        HttpResponse.json([
          {
            comment: 'Projeto consistente.',
            finalized_at: '2026-10-22T16:00:00Z',
            reviewer_name: 'Ana Ribeiro',
          },
        ]),
      ),
    );
    renderAt('/admin/equipes/9');

    const section = await screen.findByRole('region', { name: 'Parecer final da banca' });
    expect(within(section).getByText('Projeto consistente.')).toBeInTheDocument();
    expect(within(section).getByText('Ana Ribeiro')).toBeInTheDocument();
  });

  it('retifica a nota de um critério, só com valor novo dentro do máximo', async () => {
    useTeam();
    let body: unknown;
    server.use(
      mswHttp.get('*/api/admin/projects/55/evaluations', () => HttpResponse.json([EVALUATION])),
      mswHttp.post('*/api/admin/evaluations/201/rectifications', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ id: 9 }, { status: 201 });
      }),
    );
    const user = renderAt('/admin/equipes/9');

    await user.click(
      await screen.findByRole('button', {
        name: 'Retificar Inovação de Maria Souza em Entrega Preliminar',
      }),
    );
    const dialog = within(screen.getByRole('dialog'));
    fill('Nova nota *', '11');
    await user.click(dialog.getByRole('button', { name: 'Retificar nota' }));
    expect(dialog.getByText('Informe um valor de 0 a 10,00.')).toBeInTheDocument();
    expect(dialog.getByText('Informe a justificativa.')).toBeInTheDocument();
    fill('Nova nota *', '8');
    await user.click(dialog.getByRole('button', { name: 'Retificar nota' }));
    expect(dialog.getByText('A nova nota é igual à atual.')).toBeInTheDocument();

    fill('Nova nota *', '9,5');
    await user.type(dialog.getByLabelText('Justificativa *'), 'Erro de digitação.');
    await user.click(dialog.getByRole('button', { name: 'Retificar nota' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(body).toEqual({
      stage_criterion_id: 51,
      new_points: '9.50',
      reason: 'Erro de digitação.',
    });
  });

  it('mostra a soma das notas e a retificação junto do critério alterado', async () => {
    useTeam();
    const entry = (id: number, from: string, to: string, day: string, reason: string) => ({
      id,
      evaluation_id: 201,
      stage_criterion_id: 51,
      previous_points: from,
      new_points: to,
      reason,
      rectified_at: `${day}T15:00:00Z`,
    });
    server.use(
      mswHttp.get('*/api/admin/projects/55/evaluations', () => HttpResponse.json([EVALUATION])),
      mswHttp.get('*/api/admin/evaluations/201/rectifications', () =>
        HttpResponse.json([
          entry(8, '6.00', '7.00', '2030-04-26', 'Primeira revisão.'),
          entry(9, '7.00', '8.00', '2030-04-28', 'Soma errada.'),
        ]),
      ),
    );
    renderAt('/admin/equipes/9');

    const card = await screen.findByRole('article', {
      name: 'Avaliação de Maria Souza em Entrega Preliminar',
    });
    expect(card).toHaveTextContent('Soma das notas13,50 de 20,00');
    const rows = within(card).getAllByRole('listitem', { name: /^Critério/ });
    expect(await within(rows[0]!).findByText('Retificada')).toBeInTheDocument();
    expect(rows[0]).toHaveTextContent('8,00 de 10,00');
    expect(rows[1]).not.toHaveTextContent('Retificada');
    const history = within(rows[0]!).getAllByRole('listitem');
    expect(history[0]).toHaveTextContent('7,00 → 8,0028/04/2030Soma errada.');
    expect(history[1]).toHaveTextContent('6,00 → 7,0026/04/2030Primeira revisão.');
  });

  it('lista as prorrogações da equipe, a mais recente primeiro', async () => {
    useTeam();
    const extension = (id: number, ends: string, granted: string, reason: string) => ({
      id,
      stage_id: 31,
      ends_at: endOfDayIso(ends),
      reason,
      granted_at: `${granted}T15:00:00Z`,
    });
    server.use(
      mswHttp.get('*/api/admin/teams/9/deadline-extensions', () =>
        HttpResponse.json([
          extension(3, '2030-04-22', '2030-04-12', 'Viagem.'),
          extension(4, '2030-04-24', '2030-04-19', 'Atestado médico.'),
        ]),
      ),
    );
    renderAt('/admin/equipes/9');

    const section = await screen.findByRole('region', { name: 'Prorrogações concedidas' });
    const items = within(section).getAllByRole('listitem');
    // O nome da etapa vem das entregas, que podem chegar depois do histórico.
    await waitFor(() =>
      expect(items[0]).toHaveTextContent('Entrega Preliminarnovo prazo 24/04/2030'),
    );
    expect(items[0]).toHaveTextContent('Atestado médico.');
    expect(items[0]).toHaveTextContent('Concedida em 19/04/2030');
    expect(items[1]).toHaveTextContent('Viagem.');
  });

  it('lista os adiamentos da etapa, o mais recente primeiro', async () => {
    const postponement = (id: number, from: string, to: string, extra: object) => ({
      id,
      stage_id: 31,
      previous_ends_at: endOfDayIso(from),
      ends_at: endOfDayIso(to),
      previous_evaluation_ends_at: endOfDayIso('2030-04-27'),
      evaluation_ends_at: endOfDayIso('2030-04-27'),
      granted_at: `${from}T15:00:00Z`,
      ...extra,
    });
    server.use(
      mswHttp.get('*/api/admin/editions', () =>
        HttpResponse.json([{ id: 3, year: 2030, semester: 1, name: '', status: 'PUBLISHED' }]),
      ),
      mswHttp.get('*/api/admin/editions/3/stages', () => HttpResponse.json([STAGE])),
      mswHttp.get('*/api/admin/editions/3/criteria', () => HttpResponse.json([])),
      mswHttp.get('*/api/admin/stages/31', () => HttpResponse.json(STAGE)),
      mswHttp.get('*/api/admin/stages/31/deadline-extensions', () =>
        HttpResponse.json([
          postponement(1, '2030-04-10', '2030-04-15', { reason: 'Recesso.' }),
          postponement(2, '2030-04-15', '2030-04-20', {
            reason: 'Calendário acadêmico.',
            evaluation_ends_at: endOfDayIso('2030-04-30'),
          }),
        ]),
      ),
    );
    selectAdminEdition(3);
    renderAt('/admin/etapas/31');

    const section = await screen.findByRole('region', { name: 'Adiamentos anteriores' });
    const items = within(section).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('15/04/2030 → 20/04/2030Calendário acadêmico.');
    expect(items[0]).toHaveTextContent('A avaliação passou a terminar em 30/04/2030.');
    expect(items[0]).toHaveTextContent('Em 15/04/2030');
    expect(items[1]).toHaveTextContent('Recesso.');
    expect(items[1]).not.toHaveTextContent('A avaliação passou');
  });

  it('abre a etapa na edição dela, mesmo com outra selecionada no cabeçalho', async () => {
    server.use(
      mswHttp.get('*/api/admin/editions', () =>
        HttpResponse.json([
          { id: 4, year: 2031, semester: 1, name: '', status: 'SETUP' },
          { id: 3, year: 2030, semester: 1, name: '', status: 'PUBLISHED' },
        ]),
      ),
      mswHttp.get('*/api/admin/editions/3/stages', () => HttpResponse.json([STAGE])),
      mswHttp.get('*/api/admin/editions/4/stages', () => HttpResponse.json([])),
      mswHttp.get('*/api/admin/editions/:editionId/criteria', () => HttpResponse.json([])),
      mswHttp.get('*/api/admin/stages/31', () => HttpResponse.json(STAGE)),
    );
    selectAdminEdition(4);
    renderAt('/admin/etapas/31');

    expect(await screen.findByRole('button', { name: 'Adiar prazo da etapa' })).toBeInTheDocument();
    expect(screen.queryByText('Etapa não encontrada')).not.toBeInTheDocument();
  });
});

describe('Detalhe da equipe: histórico do projeto', () => {
  it('mostra o histórico de alterações do projeto', async () => {
    await http.post('/api/auth/sessions/password', {
      email: 'admin@exemplo.com',
      password: '123456',
    });
    useTeam();
    server.use(mswHttp.get('*/api/projects/55/revisions', () => HttpResponse.json([])));
    renderAt('/admin/equipes/9');

    const history = within(await screen.findByRole('region', { name: 'Histórico de alterações' }));
    expect(await history.findByText('Nenhuma alteração registrada.')).toBeInTheDocument();
  });
});
