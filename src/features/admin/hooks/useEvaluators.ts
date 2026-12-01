import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createExternalEvaluator,
  fetchActiveCourses,
  fetchEditionEvaluators,
  fetchExternalEvaluators,
  linkEditionEvaluator,
  updateEditionEvaluator,
} from '../api/evaluators.api';
import { sortEvaluators } from '../lib/evaluators';
import type { ExternalEvaluatorCreate } from '../types';

export const evaluatorKeys = {
  all: ['admin', 'evaluators'] as const,
  edition: (editionId: number) => [...evaluatorKeys.all, 'edition', editionId] as const,
  catalog: (search: string) => [...evaluatorKeys.all, 'catalog', search] as const,
  courses: ['admin', 'courses', 'active'] as const,
};

/** Avaliadores vinculados à edição, em ordem alfabética. */
export function useEditionEvaluators(editionId: number | undefined) {
  return useQuery({
    queryKey: evaluatorKeys.edition(editionId ?? 0),
    queryFn: () => fetchEditionEvaluators(editionId!),
    enabled: editionId !== undefined,
    select: sortEvaluators,
  });
}

export function useEvaluatorCatalog(search: string, enabled: boolean) {
  return useQuery({
    queryKey: evaluatorKeys.catalog(search),
    queryFn: () => fetchExternalEvaluators(search),
    enabled,
    select: (page) => page.results,
  });
}

export function useActiveCourses() {
  return useQuery({ queryKey: evaluatorKeys.courses, queryFn: fetchActiveCourses });
}

function useInvalidateEvaluators() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: evaluatorKeys.all });
}

export function useLinkEvaluator() {
  const invalidate = useInvalidateEvaluators();
  return useMutation({
    mutationFn: ({
      editionId,
      evaluatorId,
      courseId,
    }: {
      editionId: number;
      evaluatorId: number;
      courseId: number | null;
    }) => linkEditionEvaluator(editionId, { evaluator_id: evaluatorId, course_id: courseId }),
    onSettled: invalidate,
  });
}

/** A conta foi criada, mas o vínculo com a edição falhou. */
export class EvaluatorLinkError extends Error {
  constructor(cause: unknown) {
    super('evaluator_link_failed', { cause });
  }
}

/** Cria a conta e vincula à edição (duas rotas). */
export function useCreateEvaluator() {
  const invalidate = useInvalidateEvaluators();
  return useMutation({
    mutationFn: async ({
      editionId,
      courseId,
      input,
    }: {
      editionId: number;
      courseId: number | null;
      input: ExternalEvaluatorCreate;
    }) => {
      const evaluatorId = await createExternalEvaluator(input);
      try {
        return await linkEditionEvaluator(editionId, {
          evaluator_id: evaluatorId,
          course_id: courseId,
        });
      } catch (error) {
        throw new EvaluatorLinkError(error);
      }
    },
    onSettled: invalidate,
  });
}

export function useUpdateEvaluatorLink() {
  const invalidate = useInvalidateEvaluators();
  return useMutation({
    mutationFn: ({
      editionId,
      evaluatorId,
      courseId,
    }: {
      editionId: number;
      evaluatorId: number;
      courseId: number | null;
    }) => updateEditionEvaluator(editionId, evaluatorId, { course_id: courseId }),
    onSettled: invalidate,
  });
}
