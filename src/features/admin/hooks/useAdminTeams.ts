import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { disqualifyTeam, fetchAllAdminTeams } from '../api/teams.api';
import type { TeamDisqualifyInput } from '../types';

export const adminTeamsKey = (editionId: number | undefined) =>
  ['admin', 'teams', editionId] as const;

/** Todas as equipes da edição (administração, RF13). Espera a edição para não misturar edições. */
export function useAdminTeams(editionId: number | undefined) {
  return useQuery({
    queryKey: adminTeamsKey(editionId),
    queryFn: () => fetchAllAdminTeams(editionId as number),
    enabled: editionId !== undefined,
  });
}

/** Desclassifica a equipe e recarrega o detalhe e a listagem (RF13). */
export function useDisqualifyTeam(teamId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: TeamDisqualifyInput) => disqualifyTeam(teamId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['teams'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'teams'] });
    },
  });
}
