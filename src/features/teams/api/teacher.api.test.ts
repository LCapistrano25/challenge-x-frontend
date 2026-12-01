import { http as mswHttp, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { fetchTeacherLeadershipRequests } from './teacher.api';

it('percorre todas as páginas das solicitações de liderança', async () => {
  server.use(
    mswHttp.get('*/api/teacher/leadership-requests', ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get('page') ?? 1);
      return HttpResponse.json({
        count: 2,
        next: page === 1 ? 'proxima' : null,
        previous: null,
        results: [{ id: page }],
      });
    }),
  );

  await expect(fetchTeacherLeadershipRequests()).resolves.toEqual([{ id: 1 }, { id: 2 }]);
});
