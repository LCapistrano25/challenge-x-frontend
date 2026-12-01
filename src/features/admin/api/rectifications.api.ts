import { http } from '@/shared/lib/http';
import type { AdminEvaluation, Rectification, RectificationWrite } from '../types';

/** GET /api/admin/projects/{project_id}/evaluations — só as finalizadas. */
export async function fetchProjectEvaluations(projectId: number): Promise<AdminEvaluation[]> {
  const { data } = await http.get<AdminEvaluation[]>(
    `/api/admin/projects/${projectId}/evaluations`,
  );
  return data;
}

const rectificationsPath = (evaluationId: number) =>
  `/api/admin/evaluations/${evaluationId}/rectifications`;

/** GET …/rectifications — do mais antigo para o mais novo. */
export async function fetchRectifications(evaluationId: number): Promise<Rectification[]> {
  const { data } = await http.get<Rectification[]>(rectificationsPath(evaluationId));
  return data;
}

/** POST …/rectifications — altera os pontos de um critério e recalcula a nota da etapa. */
export async function createRectification(
  evaluationId: number,
  input: RectificationWrite,
): Promise<Rectification> {
  const { data } = await http.post<Rectification>(rectificationsPath(evaluationId), input);
  return data;
}
