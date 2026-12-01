import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchFinalEvaluation,
  fetchFinalists,
  saveFinalEvaluation,
  type FinalistsQuery,
} from '../api/final-evaluation.api';
import type { FinalEvaluationForm, FinalEvaluationWrite } from '../types';

export const finalKeys = {
  all: ['evaluator', 'finalists'] as const,
  list: (params: FinalistsQuery) => ['evaluator', 'finalists', 'list', params] as const,
  detail: (projectId: number) => ['evaluator', 'finalists', 'detail', projectId] as const,
};

export function useFinalists(params: FinalistsQuery = {}) {
  return useQuery({
    queryKey: finalKeys.list(params),
    queryFn: () => fetchFinalists(params),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useFinalEvaluation(projectId: number) {
  return useQuery({
    queryKey: finalKeys.detail(projectId),
    queryFn: () => fetchFinalEvaluation(projectId),
    enabled: Number.isInteger(projectId) && projectId > 0,
    retry: false,
  });
}

export function useSaveFinalEvaluation(projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: FinalEvaluationWrite) => saveFinalEvaluation(projectId, input),
    onSuccess: (evaluation) => {
      queryClient.setQueryData<FinalEvaluationForm>(finalKeys.detail(projectId), (old) =>
        old ? { ...old, evaluation } : old,
      );
      // A situação "Enviada" aparece no painel e em "Minhas avaliações".
      void queryClient.invalidateQueries({ queryKey: finalKeys.all, refetchType: 'none' });
    },
  });
}
