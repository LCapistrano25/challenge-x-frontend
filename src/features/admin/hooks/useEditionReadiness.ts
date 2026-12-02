import { useQuery } from '@tanstack/react-query';
import { fetchPublicationReadiness } from '../api/editions.api';
import { buildCriterionRows } from '../lib/criteria';
import { computeReadiness } from '../lib/readiness';
import { isRubricComplete } from '../lib/rubric';
import type { AdminEdition } from '../types';
import { useEditionEvaluators } from './useEvaluators';
import { useEvaluationSetup } from './useEvaluationSetup';
import {
  editionKeys,
  useCategories,
  useChallenges,
  useCourses,
  useEditionSdgs,
} from './useEditions';
import { useFinalForm } from './useFinalPhase';

// Fora de SETUP a rota responde 409; a edição já passou pela conferência ao publicar.
const usePublicationPending = (edition: AdminEdition) =>
  useQuery({
    queryKey: editionKeys.part(edition.id, 'publication-readiness'),
    queryFn: () => fetchPublicationReadiness(edition.id),
    enabled: edition.status === 'SETUP',
  });

/** Junta o que a edição já tem cadastrado e devolve o que falta para publicar o edital. */
export function useEditionReadiness(edition: AdminEdition) {
  const setup = useEvaluationSetup(edition.id);
  const courses = useCourses();
  const sdgs = useEditionSdgs(edition.id);
  const categories = useCategories(edition.id);
  const challenges = useChallenges(edition.id);
  const readiness = usePublicationPending(edition);
  const evaluators = useEditionEvaluators(edition.id);
  const finalForm = useFinalForm(edition.id);

  const queries = [setup, courses, sdgs, categories, challenges, readiness, evaluators, finalForm];
  const isLoading = queries.some((query) => query.isLoading);
  const isError = queries.some((query) => query.isError);
  if (isLoading || isError) return { isLoading, isError, readiness: null };

  const stageCriteria = new Map(
    [...setup.stageCriteria].map(([stageId, items]) => [stageId, items.length]),
  );
  const rubricsToReview = buildCriterionRows(
    setup.criteria,
    setup.stages,
    setup.stageCriteria,
  ).filter((row) => row.stage && !isRubricComplete(row.rubric, row.maxScore)).length;

  return {
    isLoading,
    isError,
    readiness: computeReadiness({
      edition,
      courseIds: (courses.data ?? []).map((course) => course.id),
      enabledSdgIds: (sdgs.data ?? []).map((sdg) => sdg.id),
      categories: categories.data?.length ?? 0,
      challenges: challenges.data ?? [],
      stages: setup.stages,
      criteria: setup.criteria.length,
      stageCriteria,
      rubricsToReview,
      pending: readiness.data?.pending ?? null,
      evaluators: evaluators.data?.length ?? 0,
      finalForm: finalForm.data ? (finalForm.data.published ? 'published' : 'draft') : 'none',
    }),
  };
}
