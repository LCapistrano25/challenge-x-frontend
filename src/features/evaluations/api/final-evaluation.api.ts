import { http } from '@/shared/lib/http';
import type { Paginated } from '@/shared/types/api';
import type {
  FinalEvaluation,
  FinalEvaluationForm,
  FinalEvaluationWrite,
  FinalistRow,
} from '../types';

export interface FinalistsQuery {
  course_id?: number;
  category_id?: number;
  page?: number;
  page_size?: number;
}

/** GET /api/evaluator/finalists — evaluationsListFinalists (PROPOSTO, P-29). */
export async function fetchFinalists(params: FinalistsQuery = {}) {
  const { data } = await http.get<Paginated<FinalistRow>>('/api/evaluator/finalists', { params });
  return data;
}

/** GET /api/evaluator/finalists/{project_id}/final-evaluation — evaluationsGetFinalEvaluation. */
export async function fetchFinalEvaluation(projectId: number): Promise<FinalEvaluationForm> {
  const { data } = await http.get<FinalEvaluationForm>(
    `/api/evaluator/finalists/${projectId}/final-evaluation`,
  );
  return data;
}

/** PUT /api/evaluator/finalists/{project_id}/final-evaluation — evaluationsSaveFinalEvaluation. */
export async function saveFinalEvaluation(
  projectId: number,
  input: FinalEvaluationWrite,
): Promise<FinalEvaluation> {
  const { data } = await http.put<FinalEvaluation>(
    `/api/evaluator/finalists/${projectId}/final-evaluation`,
    input,
  );
  return data;
}
