import { http } from '@/shared/lib/http';
import type { Paginated } from '@/shared/types/api';
import type { AdminTeamListItem, TeamDisqualifyInput } from '../types';

export interface AdminTeamsQuery {
  edition_id?: number;
  status?: string;
  search?: string;
  page?: number;
  page_size?: number;
}

/** GET /api/admin/teams — teamsAdminList (RF13). */
export async function fetchAdminTeams(
  params: AdminTeamsQuery = {},
): Promise<Paginated<AdminTeamListItem>> {
  const { data } = await http.get<Paginated<AdminTeamListItem>>('/api/admin/teams', { params });
  return data;
}

/**
 * Todas as equipes da edição, página a página (a API limita `page_size` a 100).
 * shortcut: carrega a edição inteira (~200 equipes) porque a API não filtra pela situação apurada;
 * se a edição passar de alguns milhares de equipes, pedir filtro `situation` no back e paginar no servidor.
 */
export async function fetchAllAdminTeams(editionId: number): Promise<AdminTeamListItem[]> {
  const all: AdminTeamListItem[] = [];
  for (let page = 1; ; page += 1) {
    const data = await fetchAdminTeams({ edition_id: editionId, page, page_size: 100 });
    all.push(...data.results);
    if (!data.next) return all;
  }
}

/** POST /api/admin/teams/{id}/disqualify — teamsDisqualify (RF13). */
export async function disqualifyTeam(teamId: number, input: TeamDisqualifyInput): Promise<void> {
  await http.post(`/api/admin/teams/${teamId}/disqualify`, input);
}
