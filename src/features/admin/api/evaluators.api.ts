import { http } from '@/shared/lib/http';
import type {
  AdminCourse,
  EditionEvaluator,
  EditionEvaluatorUpdate,
  ExternalEvaluator,
  ExternalEvaluatorCreate,
  Paginated,
} from '../types';

/** Avaliadores externos da edição (RF11), conforme docs/api/openapi.yaml. */

/** GET /api/admin/editions/{edition_id}/evaluators — vínculos e abrangências. */
export async function fetchEditionEvaluators(editionId: number): Promise<EditionEvaluator[]> {
  const { data } = await http.get<EditionEvaluator[]>(
    `/api/admin/editions/${editionId}/evaluators`,
  );
  return data;
}

/** POST /api/admin/editions/{edition_id}/evaluators — vincula avaliador já cadastrado. */
export async function linkEditionEvaluator(
  editionId: number,
  input: { evaluator_id: number; course_id: number | null },
): Promise<EditionEvaluator> {
  const { data } = await http.post<EditionEvaluator>(
    `/api/admin/editions/${editionId}/evaluators`,
    input,
  );
  return data;
}

/** PATCH .../evaluators/{evaluator_id} — abrangência; `evaluator_id` é o user_id do avaliador. */
export async function updateEditionEvaluator(
  editionId: number,
  evaluatorId: number,
  input: EditionEvaluatorUpdate,
): Promise<EditionEvaluator> {
  const { data } = await http.patch<EditionEvaluator>(
    `/api/admin/editions/${editionId}/evaluators/${evaluatorId}`,
    input,
  );
  return data;
}

/** POST /api/auth/external-evaluators — cria a conta do avaliador; devolve o user_id. */
export async function createExternalEvaluator(input: ExternalEvaluatorCreate): Promise<number> {
  const { data } = await http.post<{ external_evaluator: { user_id: number } }>(
    '/api/auth/external-evaluators',
    input,
  );
  return data.external_evaluator.user_id;
}

/** GET /api/admin/external-evaluators — catálogo de avaliadores (busca por nome ou e-mail). */
export async function fetchExternalEvaluators(search = ''): Promise<Paginated<ExternalEvaluator>> {
  const { data } = await http.get<Paginated<ExternalEvaluator>>('/api/admin/external-evaluators', {
    params: { search: search || undefined, active: true, page_size: 50 },
  });
  return data;
}

/** GET /api/admin/courses?active=true — abrangência do vínculo. */
export async function fetchActiveCourses(): Promise<AdminCourse[]> {
  const { data } = await http.get<AdminCourse[]>('/api/admin/courses', {
    params: { active: true },
  });
  return data;
}
