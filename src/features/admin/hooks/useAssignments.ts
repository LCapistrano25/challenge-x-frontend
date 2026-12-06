import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  drawEvaluators,
  fetchAssignments,
  fetchSubstitutes,
  replaceEvaluator,
} from '../api/assignments.api';

export const assignmentKeys = {
  all: ['admin', 'assignments'] as const,
  edition: (editionId: number) => [...assignmentKeys.all, editionId] as const,
  substitutes: (courseId: number) => ['admin', 'assignments', 'substitutes', courseId] as const,
};

export function useAssignments(editionId: number | undefined) {
  return useQuery({
    queryKey: assignmentKeys.edition(editionId ?? 0),
    queryFn: () => fetchAssignments(editionId!),
    enabled: editionId !== undefined,
  });
}

export function useSubstitutes(courseId: number, enabled: boolean) {
  return useQuery({
    queryKey: assignmentKeys.substitutes(courseId),
    queryFn: () => fetchSubstitutes(courseId),
    enabled,
  });
}

/** Troca e novo sorteio mudam a linha e a carga dos professores: recarrega a lista. */
function useRefresh() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: assignmentKeys.all });
}

export function useReplaceEvaluator() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (v: { projectId: number; userId: number; teacherId: number }) =>
      replaceEvaluator(v.projectId, v.userId, v.teacherId),
    onSuccess: refresh,
  });
}

export function useDrawEvaluators() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: drawEvaluators, onSuccess: refresh });
}
