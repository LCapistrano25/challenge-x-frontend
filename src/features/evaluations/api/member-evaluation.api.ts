import { http } from '@/shared/lib/http';
import type { MemberNoteCreate, MemberNoteCreated } from '../types';

/**
 * POST /api/teams/{team_id}/member-notes — teamsCreateMemberNote (RF33, confirmada).
 * Somente o LEADER ativo da equipe; o conteúdo não volta na resposta.
 */
export async function createMemberNote(
  teamId: number,
  input: MemberNoteCreate,
): Promise<MemberNoteCreated> {
  const { data } = await http.post<MemberNoteCreated>(`/api/teams/${teamId}/member-notes`, input);
  return data;
}
