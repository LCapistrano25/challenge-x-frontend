import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http as mswHttp, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { server } from '@/mocks/server';
import { http } from '@/shared/lib/http';
import { TeachersPage } from './TeachersPage';

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <TeachersPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup({ delay: null });
}

const rowOf = (name: string) => within(screen.getByText(name).closest('tr')!);

describe('Professores (administração)', () => {
  beforeEach(async () => {
    await http.post('/api/auth/sessions/password', {
      email: 'admin@exemplo.com',
      password: '123456',
    });
  });

  it('lista os professores e filtra pelos inativos', async () => {
    const user = renderPage();
    expect(await screen.findByText('Carla Mendes')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Filtrar por status'), 'false');
    await waitFor(() => expect(screen.queryByText('Carla Mendes')).not.toBeInTheDocument());
    expect(screen.getByText('Marcos Lima')).toBeInTheDocument();
  });

  it('troca o curso vinculado, enviando só os vínculos alterados', async () => {
    const user = renderPage();
    const edit = await screen.findByRole('button', { name: 'Editar vínculos de Carla Mendes' });
    await waitFor(() => expect(edit).toBeEnabled());
    await user.click(edit);

    const dialog = within(screen.getByRole('dialog', { name: 'Editar professor e cursos' }));
    await user.click(dialog.getByRole('checkbox', { name: 'Engenharia de Software' }));
    await user.click(dialog.getByRole('checkbox', { name: 'Design Digital' }));
    await user.click(dialog.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() =>
      expect(rowOf('Carla Mendes').getByText('Design Digital')).toBeInTheDocument(),
    );
    expect(rowOf('Carla Mendes').queryByText(/Engenharia de Software/)).not.toBeInTheDocument();
  });

  it('desativa o professor após confirmação', async () => {
    const user = renderPage();
    const edit = await screen.findByRole('button', { name: 'Editar vínculos de Helena Costa' });
    await waitFor(() => expect(edit).toBeEnabled());
    await user.click(edit);
    await user.click(screen.getByRole('button', { name: 'Desativar' }));
    const confirm = within(screen.getByRole('dialog', { name: 'Desativar Helena Costa?' }));
    await user.click(confirm.getByRole('button', { name: 'Desativar' }));

    await waitFor(() => expect(rowOf('Helena Costa').getByText('Inativo')).toBeInTheDocument());
  });
});

describe('Professores: coordenador do curso', () => {
  beforeEach(async () => {
    await http.post('/api/auth/sessions/password', {
      email: 'admin@exemplo.com',
      password: '123456',
    });
  });

  const HELENA = '00000000-0000-4000-8000-000000000002';
  const CARLA = '00000000-0000-4000-8000-000000000001';
  const makeCoordinator = (userId: string) =>
    http.patch(`/api/admin/teachers/${userId}`, {
      courses: [{ course_id: 1, active: true, is_coordinator: true }],
    });

  async function openCarla() {
    const user = renderPage();
    const edit = await screen.findByRole('button', { name: 'Editar vínculos de Carla Mendes' });
    await waitFor(() => expect(edit).toBeEnabled());
    await user.click(edit);
    const dialog = within(screen.getByRole('dialog', { name: 'Editar professor e cursos' }));
    const coordinator = (course: string) =>
      within(dialog.getByRole('group', { name: course })).getByRole('checkbox', {
        name: 'Coordenador',
      });
    /** Corpo do PATCH; sem resposta, o pedido segue para o mock padrão. */
    const sent: unknown[] = [];
    server.use(
      mswHttp.patch('*/api/admin/teachers/:id', async ({ request }) => {
        sent.push(await request.clone().json());
      }),
    );
    return { user, dialog, coordinator, sent };
  }

  it('avisa quem será substituído', async () => {
    await makeCoordinator(HELENA);
    const { user, coordinator } = await openCarla();

    await user.click(coordinator('Engenharia de Software'));

    await waitFor(() =>
      expect(coordinator('Engenharia de Software')).toHaveAccessibleDescription(
        'Substitui Helena Costa como coordenador do curso.',
      ),
    );
  });

  it.each([
    ['o curso não tem coordenador', null],
    ['a própria pessoa já é a coordenadora', CARLA],
  ])('não avisa quando %s', async (_, coordinatorId) => {
    if (coordinatorId) await makeCoordinator(coordinatorId);
    const { user, coordinator } = await openCarla();
    const box = coordinator('Engenharia de Software');

    // Com a marca já gravada, desmarca e marca de novo.
    if (coordinatorId) await user.click(box);
    await user.click(box);

    expect(box).toBeChecked();
    await waitFor(() => expect(screen.queryByText(/Conferindo o coordenador/)).toBeNull());
    expect(screen.queryByText(/Substitui/)).not.toBeInTheDocument();
  });

  it('sem conseguir consultar o coordenador, avisa que pode haver substituição', async () => {
    const { user, coordinator } = await openCarla();
    server.use(mswHttp.get('*/api/admin/teachers', () => new HttpResponse(null, { status: 500 })));

    await user.click(coordinator('Engenharia de Software'));

    expect(
      await screen.findByText(
        'Não foi possível conferir o coordenador atual. Salvar substitui quem houver.',
      ),
    ).toBeInTheDocument();
  });

  it('marca o coordenador só em curso vinculado', async () => {
    const { user, dialog, coordinator, sent } = await openCarla();

    expect(coordinator('Design Digital')).toBeDisabled();
    await user.click(coordinator('Engenharia de Software'));
    await user.click(dialog.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent).toEqual([{ courses: [{ course_id: 1, active: true, is_coordinator: true }] }]);
  });

  it('desvincular o curso tira a marca sem enviar is_coordinator', async () => {
    const { user, dialog, coordinator, sent } = await openCarla();

    await user.click(coordinator('Engenharia de Software'));
    await user.click(dialog.getByRole('checkbox', { name: 'Engenharia de Software' }));
    expect(coordinator('Engenharia de Software')).toBeDisabled();
    expect(coordinator('Engenharia de Software')).not.toBeChecked();
    await user.click(dialog.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent).toEqual([{ courses: [{ course_id: 1, active: false }] }]);
  });
});
