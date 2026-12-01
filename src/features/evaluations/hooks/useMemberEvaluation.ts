import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createMemberNote } from '../api/member-evaluation.api';
import type { MemberNoteCreate, MemberNoteSummary } from '../types';

export const sentMemberNotesKey = (teamId: number) =>
  ['teams', teamId, 'member-notes', 'sent'] as const;

/**
 * Integrantes avaliados nesta sessão. O RF33 não deixa o líder consultar as observações, e o
 * contrato não tem resumo do que já foi enviado: a lista vem só das respostas do POST e vive no
 * cache do navegador (some ao recarregar a página).
 */
export function useSentMemberNotes(teamId: number) {
  return useQuery({
    queryKey: sentMemberNotesKey(teamId),
    queryFn: (): MemberNoteSummary[] => [],
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

/** Envia a avaliação (POST /member-notes) e marca o integrante como enviado nesta sessão. */
export function useCreateMemberNote(teamId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: MemberNoteCreate) => createMemberNote(teamId, input),
    onSuccess: (created, input) => {
      queryClient.setQueryData<MemberNoteSummary[]>(sentMemberNotesKey(teamId), (current) => [
        ...(current ?? []).filter((item) => item.member_id !== input.member_id),
        { member_id: input.member_id, created_at: created.created_at },
      ]);
    },
  });
}
