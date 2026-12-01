import type {
  Evaluation,
  EvaluationCriterion,
  EvaluationForm,
  EvaluationWrite,
  TeacherProjectRow,
} from '@/features/deliveries';
import type { Paginated } from '@/shared/types/api';
import type { TeamRef } from '@/features/teams';
import { TEACHER_TEAMS } from './teacher-members';

/**
 * Painel e avaliação do professor (RF37/RF38) no formato de docs/api/openapi.yaml:
 * GET /api/teacher/projects e GET/PUT /api/projects/{project_id}/stages/{stage_id}/evaluation.
 * A etapa é a 22 ("Proposta de solução"), a mesma de fixtures/deliverables, para a coluna do
 * material enviado vir de GET /api/projects/{id}/deliverables.
 */

const ES = { id: 1, name: 'Engenharia de Software' };
const SI = { id: 2, name: 'Sistemas de Informação' };
export const TEACHER_STAGE = { id: 22, name: 'Proposta de solução', order: 2 };

type Base = Pick<TeacherProjectRow, 'project' | 'team' | 'challenge_course' | 'deliverable_status'>;

// Aurora, Nexo e Ponte são as mesmas equipes das observações em teacher-members.ts.
const TEAMS: Record<string, TeamRef> = Object.fromEntries(TEACHER_TEAMS.map((t) => [t.name, t]));

const row = (id: number, title: string, team: string, course: typeof ES, status = 'SUBMITTED') =>
  ({
    project: { id, title },
    team: TEAMS[team] ?? { id: id + 100, name: team, code: `DX${id}` },
    challenge_course: course,
    deliverable_status: status,
  }) as Base;

const BASE: Base[] = [
  row(41, 'Portal de Extensão', 'Equipe Aurora', SI),
  row(42, 'Biblioteca Conectada', 'Equipe Nexo', ES),
  row(43, 'Mapa de Acessibilidade', 'Equipe Ponte', ES),
  row(44, 'Agenda Comunitária', 'Equipe Elo', ES, 'NOT_SUBMITTED'),
  row(45, 'Gestão de Laboratórios', 'Equipe Prisma', SI),
  row(46, 'Rede de Voluntariado', 'Equipe Raiz', ES),
];

const CRITERIA: EvaluationCriterion[] = [
  ['Definição do problema', 'Clareza do problema e do público atendido.', '2.00'],
  ['Objetivos e justificativa', 'Coerência dos objetivos e relevância da proposta.', '3.00'],
  ['Planejamento e cronograma', 'Viabilidade das atividades e dos prazos.', '3.00'],
  ['Organização do material', 'Estrutura, referências e apresentação.', '2.00'],
].map(([name, rubric, max], index) => ({
  stage_criterion_id: 51 + index,
  criterion: { id: 21 + index, name: name!, rubric: rubric! },
  max_score: max!,
}));

const FEEDBACK =
  'A proposta está bem estruturada. Detalhem a distribuição de responsabilidades e os marcos do cronograma antes da próxima etapa.';

function evaluation(
  projectId: number,
  status: Evaluation['status'],
  points: string[],
  comment: string | null,
): Evaluation {
  const total = points.reduce((sum, value) => sum + Number(value), 0);
  return {
    id: 200 + projectId,
    project_id: projectId,
    stage_id: TEACHER_STAGE.id,
    status,
    comment,
    items: points.map((value, index) => ({
      stage_criterion_id: CRITERIA[index]!.stage_criterion_id,
      points: value,
      comment: null,
    })),
    total: total.toFixed(2),
    created_at: '2026-10-08T12:00:00Z',
    finalized_at: status === 'FINALIZED' ? '2026-10-08T12:00:00Z' : null,
  };
}

const initialEvaluations = () =>
  new Map<number, Evaluation>([
    [43, evaluation(43, 'DRAFT', ['1.50'], null)],
    [45, evaluation(45, 'FINALIZED', ['1.50', '2.50', '2.00', '2.00'], FEEDBACK)],
    [46, evaluation(46, 'FINALIZED', ['2.00', '2.50', '2.50', '1.50'], FEEDBACK)],
  ]);

let evaluations = initialEvaluations();

/** Volta às avaliações iniciais (usado entre os testes). */
export function resetTeacherMock() {
  evaluations = initialEvaluations();
}

export function buildTeacherProjects(): Paginated<TeacherProjectRow> {
  const results = BASE.map((base) => {
    const mine = evaluations.get(base.project.id);
    return {
      ...base,
      team_status: 'ACTIVE' as const,
      stage: TEACHER_STAGE,
      evaluation_count: mine?.status === 'FINALIZED' ? 1 : 0,
      min_evaluations: 2,
      my_evaluation_status: mine?.status ?? 'NOT_STARTED',
    } satisfies TeacherProjectRow;
  });
  return { count: results.length, next: null, previous: null, results };
}

const find = (projectId: number, stageId: number) =>
  stageId === TEACHER_STAGE.id ? BASE.find((b) => b.project.id === projectId) : undefined;

export function buildEvaluationForm(projectId: number, stageId: number): EvaluationForm | null {
  const base = find(projectId, stageId);
  if (!base) return null;
  return {
    project: base.project,
    stage: { id: TEACHER_STAGE.id, name: TEACHER_STAGE.name, max_score: '10.00' },
    criteria: CRITERIA,
    evaluation: evaluations.get(projectId) ?? null,
  };
}

export type SaveResult =
  | { ok: true; evaluation: Evaluation }
  | { ok: false; status: 400 | 404; code: string; message: string };

const invalid = (code: string, message: string): SaveResult => ({
  ok: false,
  status: 400,
  code,
  message,
});

/** Regras do PUT no contrato: violações voltam 400 (validation_error / points_out_of_range). */
export function saveEvaluation(
  projectId: number,
  stageId: number,
  input: EvaluationWrite,
): SaveResult {
  const base = find(projectId, stageId);
  if (!base) {
    return {
      ok: false,
      status: 404,
      code: 'not_found',
      message: 'Projeto não encontrado.',
    } as const;
  }
  if (evaluations.get(projectId)?.status === 'FINALIZED') {
    return invalid('validation_error', 'A avaliação já foi finalizada.');
  }
  if (base.deliverable_status !== 'SUBMITTED') {
    return invalid('validation_error', 'A equipe não tem entrega válida nesta etapa.');
  }
  for (const criterion of CRITERIA) {
    const item = input.items.find((i) => i.stage_criterion_id === criterion.stage_criterion_id);
    if (!item && input.status === 'FINALIZED') {
      return invalid('validation_error', `Falta a nota de "${criterion.criterion.name}".`);
    }
    const value = Number(item?.points ?? 0);
    if (!(value >= 0 && value <= Number(criterion.max_score))) {
      return invalid('points_out_of_range', `Nota inválida em "${criterion.criterion.name}".`);
    }
  }
  const items = input.items.map((i) => ({ ...i, comment: i.comment ?? null }));
  const saved: Evaluation = {
    ...evaluation(projectId, input.status, [], input.comment ?? null),
    items,
    total: items.reduce((sum, i) => sum + Number(i.points), 0).toFixed(2),
  };
  evaluations.set(projectId, saved);
  return { ok: true, evaluation: saved };
}
