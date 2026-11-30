import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import {
  fetchFinalForm,
  fetchResults,
  publishFinalForm,
  runResultsAction,
  saveFinalForm,
  type ResultsAction,
} from '../api/final-phase.api';
import type { FinalFormWrite } from '../types';

export const finalFormKey = (editionId: number) => ['admin', 'final-form', editionId] as const;
export const resultsKey = (editionId: number) => ['admin', 'results', editionId] as const;

// Pelo status HTTP: a rota que o servidor não tem responde 404 sem o corpo de erro da API.
const isNotFound = (error: unknown) => isAxiosError(error) && error.response?.status === 404;

/** Formulário da edição; `null` quando ainda não existe. */
export function useFinalForm(editionId: number | undefined) {
  return useQuery({
    queryKey: finalFormKey(editionId ?? 0),
    queryFn: () =>
      fetchFinalForm(editionId!).catch((error: unknown) => {
        if (isNotFound(error)) return null;
        throw error;
      }),
    enabled: editionId !== undefined,
  });
}

export function useFinalFormActions(editionId: number) {
  const queryClient = useQueryClient();
  const store = (form: Awaited<ReturnType<typeof saveFinalForm>>) =>
    queryClient.setQueryData(finalFormKey(editionId), form);
  return {
    save: useMutation({
      mutationFn: (input: FinalFormWrite) => saveFinalForm(editionId, input),
      onSuccess: store,
    }),
    publish: useMutation({ mutationFn: () => publishFinalForm(editionId), onSuccess: store }),
  };
}

/** Resultado da edição; `null` quando o servidor não tem a rota de consulta (404). */
export function useResults(editionId: number | undefined) {
  return useQuery({
    queryKey: resultsKey(editionId ?? 0),
    queryFn: () =>
      fetchResults(editionId!).catch((error: unknown) => {
        if (isNotFound(error)) return null;
        throw error;
      }),
    enabled: editionId !== undefined,
    // Sem a consulta no servidor, uma nova busca apagaria o retorno das ações.
    refetchOnWindowFocus: false,
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

export function useResultsAction(editionId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: ResultsAction) => runResultsAction(editionId, action),
    onSuccess: (data) => queryClient.setQueryData(resultsKey(editionId), data),
  });
}
