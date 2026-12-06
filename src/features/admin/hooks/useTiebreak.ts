import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchTiebreak, setTiebreak } from '../api/evaluation-setup.api';
import { setupKeys } from './useEvaluationSetup';

const tiebreakKey = (editionId: number) => ['admin', 'tiebreak', editionId] as const;

export function useTiebreak(editionId: number) {
  return useQuery({ queryKey: tiebreakKey(editionId), queryFn: () => fetchTiebreak(editionId) });
}

export function useSetTiebreak(editionId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (criterionIds: number[]) => setTiebreak(editionId, criterionIds),
    onSuccess: ({ criteria, history }) => {
      queryClient.setQueryData(tiebreakKey(editionId), { criteria, history });
      void queryClient.invalidateQueries({ queryKey: setupKeys.criteria(editionId) });
    },
  });
}
