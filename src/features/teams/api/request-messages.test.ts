import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { createInvitation } from './my-team.api';
import { createJoinRequest } from './teams.api';

/** Recado opcional no convite e no pedido de entrada (#399, item 3). */
describe('recado no convite e no pedido de entrada', () => {
  function capture(method: 'post', path: string) {
    const bodies: unknown[] = [];
    server.use(
      http[method](path, async ({ request }) => {
        const text = await request.text();
        bodies.push(text ? JSON.parse(text) : null);
        return HttpResponse.json({ id: 1, message: '' }, { status: 201 });
      }),
    );
    return bodies;
  }

  it('o pedido de entrada leva o recado quando há', async () => {
    const bodies = capture('post', '*/api/teams/:teamId/join-requests');
    await createJoinRequest({ teamId: 21, message: 'Sou de Direito.' });
    await createJoinRequest({ teamId: 21, message: '   ' });
    expect(bodies).toEqual([{ message: 'Sou de Direito.' }, {}]);
  });

  it('o convite leva o recado junto do e-mail', async () => {
    const bodies = capture('post', '*/api/teams/:teamId/invitations');
    await createInvitation(5, { email: 'ana@aluno.edu.br', message: 'Vem!' });
    expect(bodies).toEqual([{ email: 'ana@aluno.edu.br', message: 'Vem!' }]);
  });
});
