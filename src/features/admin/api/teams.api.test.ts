import { http as mswHttp, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { fetchAllAdminTeams } from './teams.api';

it('percorre todas as páginas da edição, 100 por vez', async () => {
  const seen: string[] = [];
  server.use(
    mswHttp.get('*/api/admin/teams', ({ request }) => {
      const params = new URL(request.url).searchParams;
      seen.push(`${params.get('edition_id')}:${params.get('page')}:${params.get('page_size')}`);
      const page = Number(params.get('page'));
      return HttpResponse.json({
        count: 3,
        next: page < 3 ? 'proxima' : null,
        previous: null,
        results: [{ id: page }],
      });
    }),
  );

  await expect(fetchAllAdminTeams(7)).resolves.toEqual([{ id: 1 }, { id: 2 }, { id: 3 }]);
  expect(seen).toEqual(['7:1:100', '7:2:100', '7:3:100']);
});
