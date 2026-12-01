/** Administração da fase final: formulário dos avaliadores externos e resultado da edição. */
import { http, HttpResponse } from 'msw';
import type { EditionResults, FinalFormWrite, ResultRow } from '@/features/admin';
import type { FinalForm } from '@/features/evaluations';

const row = (
  id: number,
  title: string,
  courseName: string,
  courseId: number,
  score: string,
): ResultRow => ({
  project: { id, title },
  team: { id: id + 100, name: `Equipe ${id}`, code: `DX${id}` },
  course: { id: courseId, name: courseName },
  category: { id: 1, name: 'Inovação' },
  final_score: score,
  course_rank: 1,
  finalist: false,
  category_rank: null,
  award: null,
});

const emptyResults = (editionId: number): EditionResults => ({
  edition_id: editionId,
  approved_at: null,
  results: [],
  excluded: [],
});

let forms = new Map<number, FinalForm>();
let results = new Map<number, EditionResults>();

export function resetFinalPhaseMock() {
  forms = new Map();
  results = new Map();
}

const error = (status: number, code: string, message: string) =>
  HttpResponse.json({ error: { code, message, details: null } }, { status });

export function adminFinalPhaseHandlers(deny: () => Response | null) {
  const base = '*/api/admin/editions/:editionId';
  const current = (editionId: number) => results.get(editionId) ?? emptyResults(editionId);
  /** Ações sobre o resultado já calculado; todas param depois da homologação. */
  const action = (params: Record<string, unknown>) => {
    const data = current(Number(params.editionId));
    if (data.approved_at) {
      return error(409, 'results_already_approved', 'O resultado já foi homologado.');
    }
    if (data.results.length === 0) {
      return error(409, 'results_not_calculated', 'As notas finais ainda não foram calculadas.');
    }
    return data;
  };

  return [
    http.get(`${base}/final-form`, ({ params }) => {
      const form = forms.get(Number(params.editionId));
      return (
        deny() ?? (form ? HttpResponse.json(form) : error(404, 'not_found', 'Sem formulário.'))
      );
    }),
    http.put(`${base}/final-form`, async ({ params, request }) => {
      const denied = deny();
      if (denied) return denied;
      const editionId = Number(params.editionId);
      const body = (await request.json()) as FinalFormWrite;
      const form: FinalForm = {
        id: 4,
        edition_id: editionId,
        title: body.title ?? null,
        published: forms.get(editionId)?.published ?? false,
        questions: body.questions.map((q, i) => ({
          ...q,
          id: 61 + i,
          max_score: q.max_score ?? null,
        })),
        created_at: '2026-10-22T16:00:00Z',
        updated_at: '2026-10-22T16:00:00Z',
      };
      forms.set(editionId, form);
      return HttpResponse.json(form);
    }),
    http.post(`${base}/final-form/publish`, ({ params }) => {
      const denied = deny();
      if (denied) return denied;
      const form = forms.get(Number(params.editionId));
      if (!form?.questions.length) {
        return error(409, 'final_form_empty', 'O formulário não tem perguntas.');
      }
      const published = { ...form, published: true };
      forms.set(form.edition_id, published);
      return HttpResponse.json(published);
    }),

    http.get(
      `${base}/results`,
      ({ params }) => deny() ?? HttpResponse.json(current(Number(params.editionId))),
    ),
    http.post(`${base}/results/calculate`, ({ params }) => {
      const denied = deny();
      if (denied) return denied;
      const editionId = Number(params.editionId);
      if (current(editionId).approved_at) {
        return error(409, 'results_already_approved', 'O resultado já foi homologado.');
      }
      const data: EditionResults = {
        ...emptyResults(editionId),
        results: [
          row(40, 'Saúde em Rede', 'Enfermagem', 1, '7.60'),
          row(41, 'Horta Circular', 'Agronomia', 2, '7.30'),
        ],
        excluded: [{ project_id: 42, team_id: 142, reason: 'PENDING_SCORE' }],
      };
      results.set(editionId, data);
      return HttpResponse.json(data);
    }),
    http.post(`${base}/finalists`, async ({ params, request }) => {
      const denied = deny();
      if (denied) return denied;
      const data = action(params);
      if (data instanceof Response) return data;
      const body = (await request.json().catch(() => ({}))) as { project_ids?: number[] };
      data.results = data.results.map((r) => ({
        ...r,
        finalist: body.project_ids ? body.project_ids.includes(r.project.id) : r.course_rank <= 3,
        category_rank: null,
        award: null,
      }));
      return HttpResponse.json(data);
    }),
    http.post(`${base}/awards/calculate`, ({ params }) => {
      const denied = deny();
      if (denied) return denied;
      const data = action(params);
      if (data instanceof Response) return data;
      let place = 0;
      data.results = data.results.map((r) => {
        if (!r.finalist) return r;
        place += 1;
        return { ...r, category_rank: place, award: place <= 3 ? (place as 1 | 2 | 3) : null };
      });
      return HttpResponse.json(data);
    }),
    http.post(`${base}/results/homologate`, ({ params }) => {
      const denied = deny();
      if (denied) return denied;
      const data = action(params);
      if (data instanceof Response) return data;
      if (!data.results.some((r) => r.award)) {
        return error(409, 'awards_not_calculated', 'O pódio não foi calculado.');
      }
      data.approved_at = '2026-11-30T12:00:00Z';
      return HttpResponse.json(data);
    }),
  ];
}
