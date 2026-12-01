import { getApiError } from '@/shared/lib/api-error';
import type { AdminTeamListItem } from '../types';

export type SituationTone = 'neutral' | 'progress' | 'success' | 'danger';

export type TeamStanding =
  NonNullable<AdminTeamListItem['situation']> | 'DISQUALIFIED' | 'DISBANDED' | 'UNCHECKED';

export const SITUATION_LABEL: Record<TeamStanding, string> = {
  UNCHECKED: 'Em formação',
  COMPLETE: 'Completa',
  INCOMPLETE: 'Incompleta',
  REQUIREMENTS_NOT_MET: 'Requisitos não atendidos',
  DISQUALIFIED: 'Desclassificada',
  DISBANDED: 'Desfeita',
};

export const SITUATION_TONE: Record<TeamStanding, SituationTone> = {
  UNCHECKED: 'neutral',
  COMPLETE: 'success',
  INCOMPLETE: 'progress',
  REQUIREMENTS_NOT_MET: 'progress',
  DISQUALIFIED: 'danger',
  DISBANDED: 'neutral',
};

/** O status (desclassificada, desfeita) prevalece; sem situação apurada, está em formação. */
export const teamStanding = (team: {
  status: AdminTeamListItem['status'];
  situation: AdminTeamListItem['situation'];
}): TeamStanding => (team.status === 'ACTIVE' ? (team.situation ?? 'UNCHECKED') : team.status);

export function describeDisqualifyError(error: unknown) {
  const apiError = getApiError(error);
  if (apiError?.code === 'team_already_disqualified') return 'A equipe já está desclassificada.';
  if (apiError?.code === 'edition_closed')
    return 'A edição está encerrada e não pode ser alterada.';
  if (apiError?.status === 403) return 'Apenas administradores podem desclassificar equipes.';
  if (apiError?.status === 404) return 'A equipe não foi encontrada.';
  return apiError?.message ?? 'Não foi possível desclassificar a equipe. Tente novamente.';
}
