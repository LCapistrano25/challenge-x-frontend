import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { disqualifyTeam, fetchAdminTeams, type AdminTeamsQuery } from '../api/teams.api';
import type { TeamDisqualifyInput } from '../types';

export const adminTeamsKey = (params: AdminTeamsQuery) => ['admin', 'teams', params] as const;

/** Lista de equipes da edição (administração, RF13). */
export function useAdminTeams(params: AdminTeamsQuery = {}) {
  return useQuery({ queryKey: adminTeamsKey(params), queryFn: () => fetchAdminTeams(params) });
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
