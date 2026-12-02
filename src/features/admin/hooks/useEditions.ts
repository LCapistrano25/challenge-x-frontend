import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchCategories,
  fetchChallenges,
  fetchCourses,
  fetchEdition,
  fetchEditionSdgs,
  fetchPublicationReadiness,
  fetchSdgCatalog,
} from '../api/editions.api';
import { fetchAdminEditions } from '../api/evaluation-setup.api';
import { adminEditionsKey } from './useAdminEdition';
import { setupKeys } from './useEvaluationSetup';

export const editionKeys = {
  all: adminEditionsKey,
  detail: (id: number) => [...adminEditionsKey, id] as const,
  part: (id: number, part: string) => [...adminEditionsKey, id, part] as const,
};

export const useEditions = () =>
  useQuery({ queryKey: editionKeys.all, queryFn: fetchAdminEditions });

export const useEdition = (id: number) =>
  useQuery({ queryKey: editionKeys.detail(id), queryFn: () => fetchEdition(id) });

/** Aviso "uma edição publicada por vez" (mensagem da API); só vale enquanto a edição está em SETUP. */
export const usePublishedEditionPending = (edition: { id: number; status: string }) =>
  useQuery({
    queryKey: editionKeys.part(edition.id, 'publication-readiness'),
    queryFn: () => fetchPublicationReadiness(edition.id),
    enabled: edition.status === 'SETUP',
    select: (readiness) => readiness.pending.published_edition ?? null,
  });

export const useSdgCatalog = () =>
  useQuery({ queryKey: ['sdgs'], queryFn: fetchSdgCatalog, staleTime: 5 * 60_000 });

export const useCourses = () =>
  useQuery({ queryKey: ['courses'], queryFn: fetchCourses, staleTime: 5 * 60_000 });

export const useEditionSdgs = (id: number) =>
  useQuery({ queryKey: editionKeys.part(id, 'sdgs'), queryFn: () => fetchEditionSdgs(id) });

export const useCategories = (id: number) =>
  useQuery({ queryKey: editionKeys.part(id, 'categories'), queryFn: () => fetchCategories(id) });

export const useChallenges = (id: number) =>
  useQuery({ queryKey: editionKeys.part(id, 'challenges'), queryFn: () => fetchChallenges(id) });

/** Invalida a edição inteira (detalhe e todas as partes) depois de uma escrita. */
export function useInvalidateEdition() {
  const queryClient = useQueryClient();
  // O prefixo cobre a lista (seletor do cabeçalho), o detalhe e as partes de cada edição.
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: editionKeys.all }),
      queryClient.invalidateQueries({ queryKey: setupKeys.all }),
    ]);
}
