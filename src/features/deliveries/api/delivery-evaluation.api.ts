import { http } from '@/shared/lib/http';
import type { Evaluation, EvaluationForm, EvaluationWrite } from '../types';

const evaluationUrl = (projectId: number, stageId: number) =>
  `/api/projects/${projectId}/stages/${stageId}/evaluation`;

/** GET …/evaluation (RF38): critérios da etapa e a avaliação do professor autenticado. */
export async function fetchStageEvaluation(
  projectId: number,
  stageId: number,
): Promise<EvaluationForm> {
  const { data } = await http.get<EvaluationForm>(evaluationUrl(projectId, stageId));
  return data;
}

/** PUT …/evaluation (RF38, x-status: proposed): cria ou atualiza a avaliação do professor. */
export async function saveStageEvaluation(
  projectId: number,
  stageId: number,
  input: EvaluationWrite,
): Promise<Evaluation> {
  const { data } = await http.put<Evaluation>(evaluationUrl(projectId, stageId), input);
  return data;
}
