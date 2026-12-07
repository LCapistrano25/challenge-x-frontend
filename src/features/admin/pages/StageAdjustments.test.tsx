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
import { CriteriaRubricsPage } from './CriteriaRubricsPage';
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
            <Route path="/admin/criterios-rubricas" element={<CriteriaRubricsPage />} />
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

const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('Ajustes de etapas, critérios e prazos', () => {
  beforeEach(async () => {
    resetAdminEditionSelection();
    await http.post('/api/auth/sessions/password', {
      email: 'admin@exemplo.com',
      password: '123456',
    });
  });

  it('adia o prazo de uma etapa publicada, só para depois do atual', async () => {
    let body: unknown;
    server.use(
      mswHttp.get('*/api/admin/editions', () =>
        HttpResponse.json([{ id: 3, year: 2030, semester: 1, name: '', status: 'PUBLISHED' }]),
      ),
      mswHttp.get('*/api/admin/editions/3/stages', () => HttpResponse.json([STAGE])),
      mswHttp.get('*/api/admin/editions/3/criteria', () => HttpResponse.json([])),
      mswHttp.post('*/api/admin/stages/31/deadline-extensions', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ id: 1 }, { status: 201 });
      }),
    );
    selectAdminEdition(3);
    const user = renderAt('/admin/etapas/31');

    await user.click(await screen.findByRole('button', { name: 'Adiar prazo da etapa' }));
    const dialog = within(screen.getByRole('dialog'));
    fill('Novo fim das entregas *', '2030-04-20');
    await user.type(dialog.getByLabelText('Justificativa *'), 'Calendário acadêmico.');
    await user.click(dialog.getByRole('button', { name: 'Adiar prazo' }));
    expect(dialog.getByText('Escolha uma data depois de 20/04/2030.')).toBeInTheDocument();

    fill('Novo fim das entregas *', '2030-04-28');
    await user.click(dialog.getByRole('button', { name: 'Adiar prazo' }));
    expect(
      dialog.getByText('A avaliação deve terminar depois do novo fim das entregas.'),
    ).toBeInTheDocument();
    expect(body).toBeUndefined();

    fill('Novo fim da avaliação', '2030-05-05');
    await user.click(dialog.getByRole('button', { name: 'Adiar prazo' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(body).toEqual({
      ends_at: endOfDayIso('2030-04-28'),
      evaluation_ends_at: endOfDayIso('2030-05-05'),
      reason: 'Calendário acadêmico.',
    });
  });

  it('exclui só critério sem etapa, após confirmação', async () => {
    let deleted: string | undefined;
    server.use(
      mswHttp.get('*/api/admin/editions/7/criteria', () =>
        HttpResponse.json([
          { id: 701, edition_id: 7, name: 'Problema e relevância', rubric: null },
          { id: 799, edition_id: 7, name: 'Critério solto', rubric: null },
        ]),
      ),
      mswHttp.delete('*/api/admin/criteria/:criterionId', ({ params }) => {
        deleted = String(params.criterionId);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const user = renderAt('/admin/criterios-rubricas');

    await user.click(await screen.findByRole('button', { name: 'Excluir Critério solto' }));
    expect(
      screen.queryByRole('button', { name: 'Excluir Problema e relevância' }),
    ).not.toBeInTheDocument();
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(deleted).toBe('799'));
  });

  it('cadastra o primeiro critério sem etapa, para poder criar a primeira etapa pontuada', async () => {
    let created: unknown;
    let linked = false;
    server.use(
      mswHttp.get('*/api/admin/editions/7/criteria', () => HttpResponse.json([])),
      mswHttp.post('*/api/admin/editions/7/criteria', async ({ request }) => {
        created = await request.json();
        return HttpResponse.json(
          { id: 1, edition_id: 7, name: 'Relevância', rubric: null },
          { status: 201 },
        );
      }),
      mswHttp.put('*/api/admin/stages/:stageId/criteria', () => {
        linked = true;
        return HttpResponse.json([]);
      }),
    );
    const user = renderAt('/admin/criterios-rubricas');

    await user.click(await screen.findByRole('button', { name: 'Novo critério' }));
    await user.type(screen.getByLabelText('Nome do critério *'), 'Relevância');
    await user.click(screen.getByRole('button', { name: 'Salvar critério' }));

    await waitFor(() => expect(created).toMatchObject({ name: 'Relevância' }));
    expect(linked).toBe(false);
  });

  it('prorroga o prazo de uma equipe em uma etapa', async () => {
    let body: unknown;
    server.use(
      mswHttp.get('*/api/teams/9', () =>
        HttpResponse.json({
          id: 9,
          name: 'Delta',
          code: 'D1',
          status: 'ACTIVE',
          members: [],
          disqualification_reason: null,
        }),
      ),
      mswHttp.get('*/api/teams/9/project', () =>
        HttpResponse.json({ id: 55, title: 'Projeto Delta', category: null, challenge: null }),
      ),
      mswHttp.get('*/api/projects/55/deliverables', () =>
        HttpResponse.json([{ stage: STAGE, fields: [], status: 'NOT_SUBMITTED', versions: [] }]),
      ),
      mswHttp.post('*/api/admin/teams/9/deadline-extensions', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(
          { error: { code: 'deadline_extension_already_granted', message: 'x' } },
          { status: 409 },
        );
      }),
    );
    const user = renderAt('/admin/equipes/9');

    await user.click(
      await screen.findByRole('button', { name: 'Prorrogar prazo de Entrega Preliminar' }),
    );
    const dialog = within(screen.getByRole('dialog'));
    fill('Novo prazo *', '2030-04-25');
    await user.click(dialog.getByRole('button', { name: 'Conceder prorrogação' }));
    expect(dialog.getByText('Informe a justificativa.')).toBeInTheDocument();

    await user.type(dialog.getByLabelText('Justificativa *'), 'Atestado médico.');
    await user.click(dialog.getByRole('button', { name: 'Conceder prorrogação' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'A equipe já tem prorrogação nesta etapa.',
    );
    expect(body).toEqual({
      stage_id: 31,
      ends_at: endOfDayIso('2030-04-25'),
      reason: 'Atestado médico.',
    });
  });

  it('mostra quando a equipe foi desclassificada', async () => {
    server.use(
      mswHttp.get('*/api/teams/9', () =>
        HttpResponse.json({
          id: 9,
          name: 'Delta',
          code: 'D1',
          status: 'DISQUALIFIED',
          members: [],
          disqualification_reason: 'Descumpriu o edital.',
          disqualified_at: '2026-09-10T15:00:00Z',
          disqualified_by: 1,
        }),
      ),
    );
    renderAt('/admin/equipes/9');

    expect(await screen.findByText('Desclassificada em 10/09/2026.')).toBeInTheDocument();
  });

  it('só consulta a equipe de uma edição encerrada', async () => {
    server.use(
      mswHttp.get('*/api/teams/9', () =>
        HttpResponse.json({
          id: 9,
          edition_id: 3,
          name: 'Delta',
          code: 'D1',
          status: 'ACTIVE',
          members: [],
          disqualification_reason: null,
        }),
      ),
      mswHttp.get('*/api/admin/editions/3', () =>
        HttpResponse.json({ id: 3, year: 2026, status: 'CLOSED' }),
      ),
      mswHttp.get('*/api/teams/9/project', () =>
        HttpResponse.json({ id: 55, title: 'Projeto Delta', category: null, challenge: null }),
      ),
      mswHttp.get('*/api/projects/55/deliverables', () =>
        HttpResponse.json([{ stage: STAGE, fields: [], status: 'NOT_SUBMITTED', versions: [] }]),
      ),
      mswHttp.get('*/api/admin/projects/55/evaluations', () =>
        HttpResponse.json([
          {
            id: 7,
            stage: STAGE,
            teacher: { id: 2, name: 'Ana Prado' },
            finalized_at: '2030-04-22T15:00:00Z',
            items: [
              {
                stage_criterion_id: 1,
                criterion_name: 'Clareza',
                points: '8.00',
                max_score: '10.00',
              },
            ],
          },
        ]),
      ),
    );
    renderAt('/admin/equipes/9');

    expect(await screen.findByText('Edição encerrada: somente consulta.')).toBeInTheDocument();
    expect(await screen.findByText('Entrega Preliminar')).toBeInTheDocument();
    expect(await screen.findByText('Clareza')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Desclassificar equipe' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Prorrogar prazo/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Retificar/ })).not.toBeInTheDocument();
  });
});
