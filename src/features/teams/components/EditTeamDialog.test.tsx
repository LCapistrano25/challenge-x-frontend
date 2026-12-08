import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { buildMyTeam } from '@/mocks/fixtures/my-team';
import type { Team } from '../types';
import { EditTeamDialog } from './EditTeamDialog';

function renderDialog(team: Team, onOpenChange = vi.fn()) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const view = (t: Team) => (
    <QueryClientProvider client={queryClient}>
      <EditTeamDialog team={t} open onOpenChange={onOpenChange} />
    </QueryClientProvider>
  );
  const { rerender } = render(view(team));
  return { onOpenChange, rerender: (t: Team) => rerender(view(t)) };
}

const group = async () =>
  within(
    within(await screen.findByRole('dialog')).getByRole('group', {
      name: 'Cursos que a equipe procura',
    }),
  );

function capturePatch() {
  const bodies: unknown[] = [];
  server.use(
    http.patch('*/api/teams/:teamId', async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json(buildMyTeam());
    }),
  );
  return bodies;
}

describe('EditTeamDialog — bordas', () => {
  it('só trocar o nome reenvia os cursos atuais (omitir manteria, mas o envio é sempre completo)', async () => {
    const bodies = capturePatch();
    renderDialog(buildMyTeam());

    const dialog = within(await screen.findByRole('dialog'));
    const name = dialog.getByLabelText(/Nome da equipe/);
    await userEvent.clear(name);
    await userEvent.type(name, '  Nova Aurora  ');
    await userEvent.click(dialog.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => expect(bodies).toEqual([{ name: 'Nova Aurora', wanted_course_ids: [3] }]));
  });

  it('cada curso tem o ícone no rótulo e o nome da caixa continua sendo o do curso', async () => {
    renderDialog(buildMyTeam());

    const cursos = await group();
    const box = await cursos.findByRole('checkbox', { name: 'Design Digital' });
    expect(box).toHaveAccessibleName('Design Digital');
    expect(box.closest('label')?.querySelector('[data-course-icon]')).toBeInTheDocument();
    for (const each of cursos.getAllByRole('checkbox')) {
      expect(each.closest('label')?.querySelector('[data-course-icon]')).toBeInTheDocument();
    }
  });

  it('curso com monograma: as iniciais não entram no nome da caixa e o id é enviado', async () => {
    server.use(
      http.get('*/api/courses', () => HttpResponse.json([{ id: 90, name: 'Óptica Avançada' }])),
    );
    const bodies = capturePatch();
    renderDialog({ ...buildMyTeam(), wanted_courses: [] });

    const cursos = await group();
    const box = await cursos.findByRole('checkbox', { name: 'Óptica Avançada' });
    expect(box).toHaveAccessibleName('Óptica Avançada');
    expect(
      box.closest('label')?.querySelector('[data-course-icon="monogram"]'),
    ).toBeInTheDocument();
    // Clicar no ícone (dentro do rótulo) também marca a caixa.
    await userEvent.click(box.closest('label')!.querySelector('svg')!);
    expect(box).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() =>
      expect(bodies).toEqual([{ name: 'Equipe Aurora', wanted_course_ids: [90] }]),
    );
  });

  it('desmarcar todos os cursos envia []', async () => {
    const bodies = capturePatch();
    renderDialog(buildMyTeam());

    const cursos = await group();
    await userEvent.click(await cursos.findByRole('checkbox', { name: 'Sistemas de Informação' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => expect(bodies).toEqual([{ name: 'Equipe Aurora', wanted_course_ids: [] }]));
  });

  it('equipe sem cursos procurados envia [] e marcar dois envia os dois, sem repetir', async () => {
    const bodies = capturePatch();
    renderDialog({ ...buildMyTeam(), wanted_courses: [] });

    const cursos = await group();
    await userEvent.click(await cursos.findByRole('checkbox', { name: 'Design Digital' }));
    await userEvent.click(cursos.getByRole('checkbox', { name: 'Administração' }));
    await userEvent.click(cursos.getByRole('checkbox', { name: 'Administração' }));
    await userEvent.click(cursos.getByRole('checkbox', { name: 'Administração' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => expect(bodies).toHaveLength(1));
    const ids = (bodies[0] as { wanted_course_ids: number[] }).wanted_course_ids;
    expect([...ids].sort()).toEqual([4, 5]);
  });

  it.each([
    [400, 'validation_error'],
    [403, 'not_team_leader'],
    [409, 'formation_closed'],
    [500, 'server_error'],
  ])('erro %i mantém o diálogo aberto com nome e cursos como estavam', async (status, code) => {
    server.use(
      http.patch('*/api/teams/:teamId', () =>
        HttpResponse.json({ error: { code, message: 'Falhou.', details: null } }, { status }),
      ),
    );
    const { onOpenChange } = renderDialog(buildMyTeam());

    const dialog = within(await screen.findByRole('dialog'));
    const cursos = await group();
    await userEvent.click(await cursos.findByRole('checkbox', { name: 'Design Digital' }));
    const name = dialog.getByLabelText(/Nome da equipe/);
    await userEvent.type(name, ' X');
    await userEvent.click(dialog.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() =>
      expect(dialog.getByRole('button', { name: 'Salvar alterações' })).toBeEnabled(),
    );
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(name).toHaveValue('Equipe Aurora X');
    expect(cursos.getByRole('checkbox', { name: 'Design Digital' })).toBeChecked();
    expect(cursos.getByRole('checkbox', { name: 'Sistemas de Informação' })).toBeChecked();
  });

  it('cursos que mudaram na equipe depois de aberto não voltam a ser enviados', async () => {
    const bodies = capturePatch();
    const team = buildMyTeam();
    const { rerender } = renderDialog(team);
    await group();

    // Outra pessoa da liderança trocou os cursos; a equipe foi recarregada.
    rerender({ ...team, wanted_courses: [{ id: 4, name: 'Design Digital' }] });
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toEqual({ name: 'Equipe Aurora', wanted_course_ids: [4] });
  });

  it('cancelar descarta o que foi mexido: ao reabrir, nome e cursos são os da equipe', async () => {
    const team = buildMyTeam();
    function Host() {
      const [open, setOpen] = useState(true);
      return (
        <QueryClientProvider client={new QueryClient()}>
          <button onClick={() => setOpen(true)}>Abrir</button>
          <EditTeamDialog team={team} open={open} onOpenChange={setOpen} />
        </QueryClientProvider>
      );
    }
    render(<Host />);

    const cursos = await group();
    await userEvent.click(await cursos.findByRole('checkbox', { name: 'Sistemas de Informação' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole('button', { name: 'Abrir' }));

    const reaberto = await group();
    expect(await reaberto.findByRole('checkbox', { name: 'Sistemas de Informação' })).toBeChecked();
  });
});
