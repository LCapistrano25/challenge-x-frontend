import { http } from '@/shared/lib/http';
import type { FinalFeedback, ProjectScores } from '../types';

/**
 * GET /api/projects/{project_id}/scores — evaluationsGetProjectScores (RF32, confirmado).
 * Por etapa pontuada: nota, situação, média por critério e feedbacks dos professores.
 */
export async function fetchProjectScores(projectId: number): Promise<ProjectScores> {
  const { data } = await http.get<ProjectScores>(`/api/projects/${projectId}/scores`);
  return data;
}

/**
 * GET /api/projects/{project_id}/final-feedback — evaluationsListFinalFeedback (RF43).
 * Equipe: vazio até a homologação, depois sem o nome; admin: sempre, com o nome.
 */
export async function fetchFinalFeedback(projectId: number): Promise<FinalFeedback[]> {
  const { data } = await http.get<FinalFeedback[]>(`/api/projects/${projectId}/final-feedback`);
  return data;
}
