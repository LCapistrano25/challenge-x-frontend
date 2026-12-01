import { http } from '@/shared/lib/http';
import type { DeadlineExtension, StageDeadlineExtension } from '../types';

/** StageDeadlineExtensionWrite */
export interface StageExtensionWrite {
  ends_at: string;
  evaluation_ends_at?: string;
  reason: string;
}

/** DeadlineExtensionWrite */
export interface TeamExtensionWrite {
  stage_id: number;
  ends_at: string;
  reason: string;
}

/** POST /api/admin/stages/{stage_id}/deadline-extensions — adia a etapa para todas as equipes. */
export async function extendStageDeadline(
  stageId: number,
  input: StageExtensionWrite,
): Promise<void> {
  await http.post(`/api/admin/stages/${stageId}/deadline-extensions`, input);
}

/** POST /api/admin/teams/{team_id}/deadline-extensions — vale só para a equipe. */
export async function extendTeamDeadline(teamId: number, input: TeamExtensionWrite): Promise<void> {
  await http.post(`/api/admin/teams/${teamId}/deadline-extensions`, input);
}

/** GET /api/admin/stages/{stage_id}/deadline-extensions — do mais antigo para o mais novo. */
export async function fetchStageExtensions(stageId: number): Promise<StageDeadlineExtension[]> {
  const { data } = await http.get<StageDeadlineExtension[]>(
    `/api/admin/stages/${stageId}/deadline-extensions`,
  );
  return data;
}

/** GET /api/admin/teams/{team_id}/deadline-extensions */
export async function fetchTeamExtensions(teamId: number): Promise<DeadlineExtension[]> {
  const { data } = await http.get<DeadlineExtension[]>(
    `/api/admin/teams/${teamId}/deadline-extensions`,
  );
  return data;
}
