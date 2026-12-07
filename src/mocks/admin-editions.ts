import { http, HttpResponse } from 'msw';
import type { Category, Challenge, Sdg } from '@/features/admin';
import { DEFAULT_CATEGORIES, DEFAULT_CRITERIA } from './fixtures/edition-defaults';
import type { buildEvaluationSetup } from './fixtures/evaluation-setup';
import { SETUP_EDITION_ID } from './fixtures/evaluation-setup';

// Edições, ODS, categorias e desafios (ADMIN). As edições são as mesmas das telas de etapas e
// critérios (evaluationSetup); este módulo só guarda o que é exclusivo daqui.

interface Context {
  setup: () => ReturnType<typeof buildEvaluationSetup>;
  courses: { id: number; name: string }[];
  /** Resposta 403 quando a sessão simulada não é de administrador. */
  deny: () => Response | null;
}

const apiError = (status: number, code: string, message: string, details: unknown = null) =>
  HttpResponse.json({ error: { code, message, details } }, { status });
const notFound = () => apiError(404, 'not_found', 'Não encontrado.');

const NOW = '2026-10-22T16:00:00Z';
const stamp = { created_at: NOW, updated_at: NOW };

const sdg = (id: number, title: string): Sdg => ({
  id,
  number: id,
  title,
  description: null,
  icon: null,
});
const SDG_CATALOG = [
  sdg(4, 'Educação de Qualidade'),
  sdg(9, 'Indústria, Inovação e Infraestrutura'),
  sdg(11, 'Cidades e Comunidades Sustentáveis'),
];

function initialState() {
  const e = SETUP_EDITION_ID;
  return {
    nextId: 3000,
    tiebreakHistory: {} as Record<number, unknown[]>,
    editionSdgs: { [e]: [9] } as Record<number, number[]>,
    categories: [
      {
        id: 2,
        edition_id: e,
        name: 'Protótipos e Artefatos',
        description: null,
        active: true,
        ...stamp,
      },
    ] as Category[],
    challenges: [
      {
        id: 15,
        edition_id: e,
        course: { id: 1, name: 'Engenharia de Software' },
        sdg: { id: 9, number: 9, title: 'Indústria, Inovação e Infraestrutura' },
        description: 'Reduzir o desperdício de água no campus.',
        active: true,
        ...stamp,
      },
    ] as Challenge[],
  };
}

let state = initialState();

export function resetAdminEditionsMock() {
  state = initialState();
}

const readJson = async (request: Request) => (await request.json()) as Record<string, unknown>;
const ofEdition = <T extends { edition_id: number }>(list: T[], id: unknown) =>
  list.filter((item) => item.edition_id === Number(id));

export function adminEditionHandlers({ setup, courses, deny }: Context) {
  const editionOf = (id: unknown) => setup().editions.find((e) => e.id === Number(id));
  const publishedElsewhere = (id: unknown) => {
    const open = setup().editions.find((e) => e.status === 'PUBLISHED' && e.id !== Number(id));
    return open
      ? `Encerre a edição publicada (${open.name ?? `Desafio X ${open.year}/${open.semester}`}) antes de publicar outra.`
      : null;
  };

  const tiebreakOf = (editionId: number) => ({
    criteria: ofEdition(setup().criteria, editionId)
      .map(({ id, name, tiebreak_order }) => ({ id, name, tiebreak_order }))
      .sort((a, b) => (a.tiebreak_order ?? 99) - (b.tiebreak_order ?? 99)),
    history: state.tiebreakHistory[editionId] ?? [],
  });

  return [
    http.get('*/api/sdgs', () => HttpResponse.json(SDG_CATALOG)),

    http.post('*/api/admin/editions', async ({ request }) => {
      const denied = deny();
      if (denied) return denied;
      const body = await readJson(request);
      const { editions } = setup();
      if (editions.some((e) => e.year === body.year && e.semester === body.semester)) {
        return apiError(409, 'edition_exists', 'Já existe edição para este ano e semestre.');
      }
      const created = {
        id: state.nextId++,
        year: Number(body.year),
        semester: Number(body.semester) as 1 | 2,
        name: (body.name as string | null) ?? null,
        status: 'SETUP' as const,
        regulation_url: null,
        min_members: 3,
        max_members: 5,
        published_at: null,
        closed_at: null,
        ...stamp,
      };
      setup().editions = [...editions, created];
      // Como na API: a edição nova já nasce com as categorias e os critérios do Quadro 1.
      for (const name of DEFAULT_CATEGORIES) {
        state.categories.push({
          id: state.nextId++,
          edition_id: created.id,
          name,
          description: null,
          active: true,
          ...stamp,
        });
      }
      setup().criteria = [
        ...setup().criteria,
        ...DEFAULT_CRITERIA.map(([name, tiebreak_order, rubric]) => ({
          id: state.nextId++,
          edition_id: created.id,
          name,
          rubric,
          tiebreak_order,
          ...stamp,
        })),
      ];
      return HttpResponse.json(created, { status: 201 });
    }),
    http.get('*/api/admin/editions/:id/tiebreak', ({ params }) => {
      const denied = deny();
      if (denied) return denied;
      if (!editionOf(params.id)) return notFound();
      return HttpResponse.json(tiebreakOf(Number(params.id)));
    }),
    http.put('*/api/admin/editions/:id/tiebreak', async ({ params, request }) => {
      const denied = deny();
      if (denied) return denied;
      const edition = editionOf(params.id);
      if (!edition) return notFound();
      if (edition.status === 'CLOSED') {
        return apiError(409, 'edition_closed', 'A edição está encerrada e não pode ser alterada.');
      }
      const ids = ((await readJson(request)).criterion_ids as number[]) ?? [];
      const mine = ofEdition(setup().criteria, edition.id);
      if (new Set(ids).size !== ids.length || ids.some((id) => !mine.some((c) => c.id === id))) {
        return apiError(400, 'validation_error', 'Dados inválidos.', {
          criterion_ids: ['Critério repetido ou de outra edição.'],
        });
      }
      const before = tiebreakOf(edition.id).criteria;
      const refs = (list: typeof before) => list.filter((c) => c.tiebreak_order != null);
      setup().criteria = setup().criteria.map((c) =>
        c.edition_id === edition.id
          ? { ...c, tiebreak_order: ids.includes(c.id) ? ids.indexOf(c.id) + 1 : null }
          : c,
      );
      const after = tiebreakOf(edition.id).criteria;
      const ref = ({ id, name }: { id: number; name: string }) => ({ id, name });
      if (
        refs(before)
          .map((c) => c.id)
          .join() !==
        refs(after)
          .map((c) => c.id)
          .join()
      ) {
        state.tiebreakHistory[edition.id] = [
          {
            changed_by: { user_id: 1, name: 'Ana Admin' },
            created_at: new Date().toISOString(),
            previous: refs(before).map(ref),
            current: refs(after).map(ref),
          },
          ...(state.tiebreakHistory[edition.id] ?? []),
        ];
      }
      return HttpResponse.json({ ...tiebreakOf(edition.id), ranking_recalculated: false });
    }),
    http.get('*/api/admin/editions/:id', ({ params }) => {
      const edition = editionOf(params.id);
      return deny() ?? (edition ? HttpResponse.json(edition) : notFound());
    }),
    http.patch('*/api/admin/editions/:id', async ({ params, request }) => {
      const denied = deny();
      if (denied) return denied;
      const edition = editionOf(params.id);
      if (!edition) return notFound();
      const body = await readJson(request);
      if (Number(body.min_members) > Number(body.max_members)) {
        return apiError(400, 'validation_error', 'Dados inválidos.', {
          max_members: ['O máximo deve ser maior ou igual ao mínimo.'],
        });
      }
      Object.assign(edition, body);
      return HttpResponse.json(edition);
    }),
    http.post('*/api/admin/editions/:id/publish', async ({ params, request }) => {
      const denied = deny();
      if (denied) return denied;
      const edition = editionOf(params.id);
      if (!edition) return notFound();
      if (edition.status !== 'SETUP') {
        return apiError(
          409,
          'edition_not_in_setup',
          'Somente edições em configuração podem ser publicadas.',
        );
      }
      const open = publishedElsewhere(edition.id);
      if (open) {
        return apiError(409, 'publication_requirements_not_met', 'Pendências.', {
          published_edition: open,
        });
      }
      // Só o tipo do corpo: ler o multipart no jsdom não é confiável.
      if (!request.headers.get('content-type')?.startsWith('multipart/form-data')) {
        return apiError(400, 'validation_error', 'Envie o edital em PDF.', {
          notice_file: ['Campo obrigatório.'],
        });
      }
      const total = setup()
        .stages.filter((s) => s.edition_id === edition.id && s.scored)
        .reduce((sum, s) => sum + Number(s.max_score), 0);
      if (total !== 10) {
        return apiError(
          409,
          'publication_requirements_not_met',
          'Há parametrizações obrigatórias pendentes; ver details.',
          { stages: ['As etapas pontuadas devem somar 10,00 pontos.'] },
        );
      }
      Object.assign(edition, {
        status: 'PUBLISHED',
        published_at: NOW,
        regulation_url: `/api/public/editions/${edition.id}/regulation/mock`,
      });
      return HttpResponse.json(edition);
    }),
    http.get('*/api/admin/editions/:id/publication-readiness', ({ params }) => {
      const open = publishedElsewhere(params.id);
      return (
        deny() ??
        HttpResponse.json({ ready: !open, pending: open ? { published_edition: open } : {} })
      );
    }),
    http.delete('*/api/admin/editions/:id', ({ params }) => {
      const denied = deny();
      if (denied) return denied;
      const edition = editionOf(params.id);
      if (!edition) return notFound();
      if (edition.status !== 'SETUP') {
        return apiError(
          409,
          'edition_not_in_setup',
          'Só edições em configuração podem ser excluídas.',
        );
      }
      setup().editions = setup().editions.filter((e) => e.id !== edition.id);
      return new HttpResponse(null, { status: 204 });
    }),
    http.post('*/api/admin/editions/:id/close', ({ params }) => {
      const denied = deny();
      if (denied) return denied;
      const edition = editionOf(params.id);
      if (!edition) return notFound();
      if (edition.status !== 'PUBLISHED') {
        return apiError(409, 'edition_not_published', 'A edição ainda não foi publicada.');
      }
      Object.assign(edition, { status: 'CLOSED', closed_at: NOW });
      return HttpResponse.json(edition);
    }),

    http.get('*/api/admin/editions/:id/sdgs', ({ params }) => {
      const enabled = state.editionSdgs[Number(params.id)] ?? [];
      return deny() ?? HttpResponse.json(SDG_CATALOG.filter((s) => enabled.includes(s.id)));
    }),
    http.put('*/api/admin/editions/:id/sdgs', async ({ params, request }) => {
      const denied = deny();
      if (denied) return denied;
      const ids = (await readJson(request)).sdg_ids as number[];
      if (ofEdition(state.challenges, params.id).some((c) => !ids.includes(c.sdg.id))) {
        return apiError(409, 'sdg_in_use', 'Uma ODS usada por desafio não pode ser removida.');
      }
      state.editionSdgs[Number(params.id)] = ids;
      return HttpResponse.json(SDG_CATALOG.filter((s) => ids.includes(s.id)));
    }),

    http.get(
      '*/api/admin/editions/:id/categories',
      ({ params }) => deny() ?? HttpResponse.json(ofEdition(state.categories, params.id)),
    ),
    http.post('*/api/admin/editions/:id/categories', async ({ params, request }) => {
      const denied = deny();
      if (denied) return denied;
      const body = await readJson(request);
      if (ofEdition(state.categories, params.id).some((c) => c.name === body.name)) {
        return apiError(409, 'category_name_taken', 'Já existe categoria com este nome na edição.');
      }
      const created: Category = {
        id: state.nextId++,
        edition_id: Number(params.id),
        name: String(body.name),
        description: (body.description as string | null) ?? null,
        active: true,
        ...stamp,
      };
      state.categories.push(created);
      return HttpResponse.json(created, { status: 201 });
    }),
    http.patch('*/api/admin/categories/:id', async ({ params, request }) => {
      const denied = deny();
      if (denied) return denied;
      const category = state.categories.find((c) => c.id === Number(params.id));
      if (!category) return notFound();
      Object.assign(category, await readJson(request));
      return HttpResponse.json(category);
    }),
    http.delete('*/api/admin/categories/:id', ({ params }) => {
      const denied = deny();
      if (denied) return denied;
      state.categories = state.categories.filter((c) => c.id !== Number(params.id));
      return new HttpResponse(null, { status: 204 });
    }),

    http.get(
      '*/api/admin/editions/:id/challenges',
      ({ params }) => deny() ?? HttpResponse.json(ofEdition(state.challenges, params.id)),
    ),
    http.post('*/api/admin/editions/:id/challenges', async ({ params, request }) => {
      const denied = deny();
      if (denied) return denied;
      const body = await readJson(request);
      const course = courses.find((c) => c.id === body.course_id);
      const found = SDG_CATALOG.find((s) => s.id === body.sdg_id);
      if (!course || !found) return apiError(400, 'validation_error', 'Dados inválidos.');
      const created: Challenge = {
        id: state.nextId++,
        edition_id: Number(params.id),
        course,
        sdg: { id: found.id, number: found.number, title: found.title },
        description: String(body.description),
        active: true,
        ...stamp,
      };
      state.challenges.push(created);
      return HttpResponse.json(created, { status: 201 });
    }),
    http.patch('*/api/admin/challenges/:id', async ({ params, request }) => {
      const denied = deny();
      if (denied) return denied;
      const challenge = state.challenges.find((c) => c.id === Number(params.id));
      if (!challenge) return notFound();
      const { active, description } = await readJson(request);
      if (active !== undefined) challenge.active = Boolean(active);
      if (description !== undefined) challenge.description = String(description);
      return HttpResponse.json(challenge);
    }),
  ];
}
