import { http } from '@/shared/lib/http';
import type { Paginated } from '@/shared/types/api';
import { sameTeamCode } from '../lib/team-formation';
import type {
  AvailableTeamsParams,
  Invitation,
  InvitationResponse,
  InvitableStudent,
  InvitationStatus,
  JoinRequest,
  RequestStatus,
  Team,
  TeamCreate,
  TeamListing,
} from '../types';

type RawTeamListing = Partial<TeamListing> & {
  id: number;
  name: string;
  code: string;
  members_count?: number;
  available_vacancies?: number;
};

function normalizeTeamListing(item: RawTeamListing): TeamListing {
  return {
    id: item.id,
    name: item.name,
    code: item.code,
    member_count: item.member_count ?? item.members_count ?? 0,
    available_slots: item.available_slots ?? item.available_vacancies ?? 0,
    courses: Array.isArray(item.courses) ? item.courses : [],
    wanted_courses: Array.isArray(item.wanted_courses) ? item.wanted_courses : [],
    leader: item.leader ?? null,
    project: item.project ?? null,
  };
}

function normalizeText(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/** GET /api/teams — teamsListAvailable (RF24): equipes ativas da edição vigente com vagas. */
export async function fetchAvailableTeams(
  params: AvailableTeamsParams = {},
): Promise<Paginated<TeamListing>> {
  const { data } = await http.get<Paginated<RawTeamListing> | RawTeamListing[]>('/api/teams', {
    params,
  });

  if (Array.isArray(data)) {
    const query = params.search?.trim() ?? '';
    const filtered = data.map(normalizeTeamListing).filter((team) => {
      if (!query) return true;
      const needle = normalizeText(query);
      return (
        normalizeText(team.name).includes(needle) ||
        sameTeamCode(team.code, query) ||
        normalizeText(team.code).includes(needle)
      );
    });

    const pageSize = Math.max(1, params.page_size ?? 10);
    const page = Math.max(1, params.page ?? 1);
    const start = (page - 1) * pageSize;
    const results = filtered.slice(start, start + pageSize);
    return {
      count: filtered.length,
      next: start + pageSize < filtered.length ? String(page + 1) : null,
      previous: page > 1 ? String(page - 1) : null,
      results,
    };
  }

  return {
    count: typeof data.count === 'number' ? data.count : 0,
    next: data.next ?? null,
    previous: data.previous ?? null,
    results: Array.isArray(data.results) ? data.results.map(normalizeTeamListing) : [],
  };
}

/**
 * POST /api/teams — teamsCreate (RF21). O criador vira LEADER e a API gera o código.
 */
export async function createTeam(input: TeamCreate): Promise<Team> {
  const { data } = await http.post<Team>('/api/teams', input);
  return data;
}

/** POST /api/teams/{team_id}/join-requests — teamsCreateJoinRequest (RF24), recado opcional (#399). */
export async function createJoinRequest({
  teamId,
  message = '',
}: {
  teamId: number;
  message?: string;
}): Promise<JoinRequest> {
  const text = message.trim();
  const { data } = await http.post<JoinRequest>(
    `/api/teams/${teamId}/join-requests`,
    text ? { message: text } : {},
  );
  return data;
}

/** GET /api/me/join-requests — teamsListMyJoinRequests (RF24). */
export async function fetchMyJoinRequests(status?: RequestStatus): Promise<JoinRequest[]> {
  const { data } = await http.get<JoinRequest[]>('/api/me/join-requests', {
    params: status ? { status } : undefined,
  });
  return data;
}

/** GET /api/me/invitations — teamsListMyInvitations (RF23): convites recebidos pelo aluno. */
export async function fetchMyInvitations(status?: InvitationStatus): Promise<Invitation[]> {
  const { data } = await http.get<Invitation[]>('/api/me/invitations', {
    params: status ? { status } : undefined,
  });
  return data;
}

/**
 * Convites pendentes com vagas e cursos da equipe, que o convite não traz: vêm da busca pelo
 * código. Equipe lotada ou busca com erro deixa o convite sem esses dados.
 */
export async function fetchPendingInvitationsWithTeam(): Promise<Invitation[]> {
  const invitations = await fetchMyInvitations('PENDING');
  return Promise.all(
    invitations.map(async (invitation) => {
      const team = await findTeamByCode(invitation.team.code).catch(() => null);
      return team
        ? { ...invitation, team_courses: team.courses, available_slots: team.available_slots }
        : invitation;
    }),
  );
}

/**
 * POST /api/invitations/{invitation_id}/respond — teamsRespondInvitation (RF23).
 * Ao aceitar, o aluno entra como MEMBER (se houver vaga e não estiver em outra equipe).
 */
export async function respondInvitation(
  invitationId: number,
  status: InvitationResponse['status'],
): Promise<Invitation> {
  const body: InvitationResponse = { status };
  const { data } = await http.post<Invitation>(`/api/invitations/${invitationId}/respond`, body);
  return data;
}

/**
 * "Já tem um código?": localiza a equipe pelo código usando a busca de GET /api/teams.
 * Não há rota de consulta por código no openapi; supõe-se que `search` também procure no
 * código (confirmar com o back-end). Só equipes com vagas aparecem nessa lista, então
 * equipe lotada também resulta em null.
 */
export async function findTeamByCode(code: string): Promise<TeamListing | null> {
  const page = await fetchAvailableTeams({ search: code, page_size: 20 });
  return page.results.find((team) => sameTeamCode(team.code, code)) ?? null;
}

/** GET /api/me/invitable-students — colegas para convidar ao criar a equipe (#399). */
export async function fetchMyInvitableStudents(
  search: string,
): Promise<Paginated<InvitableStudent>> {
  const { data } = await http.get<Paginated<InvitableStudent>>('/api/me/invitable-students', {
    params: { search },
  });
  return data;
}
