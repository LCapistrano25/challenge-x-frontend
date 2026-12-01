import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchStageEvaluation, saveStageEvaluation } from '../api/delivery-evaluation.api';
import type { EvaluationForm, EvaluationWrite } from '../types';
import { teacherProjectsKey } from './useTeacherProjects';

export const stageEvaluationKey = (projectId: number, stageId: number) =>
  ['deliveries', 'evaluation', projectId, stageId] as const;

export function useStageEvaluation(projectId: number, stageId: number) {
  return useQuery({
    queryKey: stageEvaluationKey(projectId, stageId),
    queryFn: () => fetchStageEvaluation(projectId, stageId),
    enabled: projectId > 0 && stageId > 0,
    retry: false,
  });
}

export function useSaveStageEvaluation(projectId: number, stageId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: EvaluationWrite) => saveStageEvaluation(projectId, stageId, input),
    onSuccess: (evaluation) => {
      queryClient.setQueryData<EvaluationForm>(stageEvaluationKey(projectId, stageId), (form) =>
        form ? { ...form, evaluation } : form,
      );
      // O painel mostra a entrega como "Avaliado" assim que a avaliação é publicada.
      void queryClient.invalidateQueries({ queryKey: teacherProjectsKey });
    },
  });
}
