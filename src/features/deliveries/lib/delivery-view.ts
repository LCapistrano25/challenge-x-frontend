import type { DeliveryStatus, TeacherProjectRow } from '../types';

export const STATUS_LABEL: Record<DeliveryStatus, string> = {
  PENDING_EVALUATION: 'Pendente de Avaliação',
  EVALUATED: 'Avaliado',
  NOT_SUBMITTED: 'Não enviada',
  NOT_DELIVERED: 'Não entregue',
};

export const STATUS_NOTE: Record<DeliveryStatus, string> = {
  PENDING_EVALUATION: 'Falta avaliar',
  EVALUATED: 'Nota e feedback publicados',
  NOT_SUBMITTED: 'Prazo da equipe em aberto',
  NOT_DELIVERED: 'Prazo encerrado sem envio',
};

/** Só há o que abrir quando a equipe entregou (o PUT exige entrega válida). */
export const ACTION_LABEL: Partial<Record<DeliveryStatus, string>> = {
  PENDING_EVALUATION: 'Avaliar entrega',
  EVALUATED: 'Ver avaliação',
};

/** Situação no painel: avaliação finalizada vence; senão, entregue = pendente de avaliação. */
export function deliveryStatus(row: TeacherProjectRow): DeliveryStatus {
  if (row.my_evaluation_status === 'FINALIZED') return 'EVALUATED';
  return row.deliverable_status === 'SUBMITTED' ? 'PENDING_EVALUATION' : row.deliverable_status;
}

const PRIORITY: Record<DeliveryStatus, number> = {
  PENDING_EVALUATION: 0,
  NOT_SUBMITTED: 1,
  NOT_DELIVERED: 2,
  EVALUATED: 3,
};

/** Pendentes primeiro; a ordem do back-end é mantida dentro de cada situação. */
export const byPriority = (rows: TeacherProjectRow[]) =>
  [...rows].sort((a, b) => PRIORITY[deliveryStatus(a)] - PRIORITY[deliveryStatus(b)]);

export const rowKey = (row: TeacherProjectRow) => `${row.project.id}-${row.stage.id}`;

/** Equipe desclassificada ou desfeita não entrega nem é avaliada; o que já foi avaliado fica. */
export const isBlockedByTeam = (row: TeacherProjectRow) =>
  row.team_status !== 'ACTIVE' && deliveryStatus(row) !== 'EVALUATED';

export function summarize(all: TeacherProjectRow[]) {
  const rows = all.filter((r) => !isBlockedByTeam(r));
  const count = (status: DeliveryStatus) => rows.filter((r) => deliveryStatus(r) === status).length;
  const total = rows.length;
  const evaluated = count('EVALUATED');
  return {
    // Uma linha por etapa: o rodapé conta linhas e o card, projetos.
    total: all.length,
    projects: new Set(all.map((r) => r.project.id)).size,
    evaluable: total,
    pending: count('PENDING_EVALUATION'),
    evaluated,
    progress: total === 0 ? 0 : Math.round((evaluated / total) * 100),
    next: rows.find((r) => deliveryStatus(r) === 'PENDING_EVALUATION') ?? null,
  };
}

/** Cursos distintos das linhas, para o filtro. */
export function coursesOf(rows: TeacherProjectRow[]) {
  const byId = new Map(rows.map((r) => [r.challenge_course.id, r.challenge_course]));
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export interface DeliveryFilters {
  /** Id do curso, em texto (valor do select). */
  course: string;
  status: string;
  query: string;
}

export function filterDeliveries(rows: TeacherProjectRow[], filters: DeliveryFilters) {
  const query = filters.query.trim().toLowerCase();
  return rows.filter(
    (r) =>
      (!filters.course || String(r.challenge_course.id) === filters.course) &&
      (!filters.status || deliveryStatus(r) === filters.status) &&
      (!query || `${r.project.title} ${r.team.name}`.toLowerCase().includes(query)),
  );
}

/** Tela de avaliação da etapa do projeto. */
export const deliveryPath = (row: Pick<TeacherProjectRow, 'project' | 'stage'>) =>
  `/professor/projetos/${row.project.id}/etapas/${row.stage.id}`;
