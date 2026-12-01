import { http } from '@/shared/lib/http';
import type { Paginated } from '@/shared/types/api';
import type {
  LeadershipDecision,
  LeadershipRequest,
  MemberNote,
  RequestStatus,
  TeacherProjectRow,
} from '../types';

/** Tamanho de página das listas do professor; a tela filtra na própria página. */
export const TEACHER_PAGE_SIZE = 100;

/**
 * GET /api/teacher/leadership-requests — teamsListTeacherLeadershipRequests (RF40, confirmado).
 * Solicitações das equipes cujo desafio pertence a cursos com vínculo ativo do professor.
 */
export async function fetchTeacherLeadershipRequests(
  status?: RequestStatus,
): Promise<LeadershipRequest[]> {
  const all: LeadershipRequest[] = [];
  for (let page = 1; ; page += 1) {
    const { data } = await http.get<Paginated<LeadershipRequest>>(
      '/api/teacher/leadership-requests',
      { params: { page, page_size: TEACHER_PAGE_SIZE, ...(status ? { status } : {}) } },
    );
    all.push(...data.results);
    if (!data.next) return all;
  }
}

/**
 * POST /api/leadership-requests/{id}/decide — teamsDecideLeadershipRequest (RF28/RF40,
 * confirmado). Na aprovação o solicitante vira LEADER; a recusa mantém a equipe sem líder.
 */
export async function decideLeadershipRequest(
  id: number,
  input: LeadershipDecision,
): Promise<LeadershipRequest> {
  const { data } = await http.post<LeadershipRequest>(
    `/api/leadership-requests/${id}/decide`,
    input,
  );
  return data;
}

/**
 * GET /api/teacher/projects — evaluationsListTeacherProjects (RF37, confirmado). Usado aqui
 * para listar as equipes dos cursos vinculados e escolher de qual consultar as avaliações.
 */
export async function fetchTeacherProjects(): Promise<TeacherProjectRow[]> {
  const { data } = await http.get<Paginated<TeacherProjectRow>>('/api/teacher/projects', {
    params: { page_size: TEACHER_PAGE_SIZE },
  });
  return data.results;
}

/**
 * GET /api/teams/{team_id}/member-notes — teamsListMemberNotes (RF39, confirmado). Exclusivo de
 * professor do curso e admin: as avaliações que o líder registrou sobre os integrantes.
 */
export async function fetchTeamMemberNotes(teamId: number): Promise<MemberNote[]> {
  const { data } = await http.get<MemberNote[]>(`/api/teams/${teamId}/member-notes`);
  return data;
}
