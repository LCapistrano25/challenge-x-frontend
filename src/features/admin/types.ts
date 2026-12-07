/**
 * Tipos da configuração da avaliação (RF06, RF07, RF08), no formato de docs/api/openapi.yaml.
 * Decimais chegam como string ("3.00"); a conversão para número fica em lib/score.ts.
 */

import type { StageVideo } from '@/shared/types/api';

/** EditionStatus (área administrativa). */
export type AdminEditionStatus = 'SETUP' | 'PUBLISHED' | 'CLOSED';

/** Edition (GET /api/admin/editions). */
export interface AdminEdition {
  id: number;
  year: number;
  semester: 1 | 2;
  name: string | null;
  status: AdminEditionStatus;
  regulation_url: string | null;
  min_members: number;
  max_members: number;
  published_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

/** StageType: FINAL não compõe a nota de 0 a 10 (P-20). */
export type StageKind = 'FORMATION' | 'SUBMISSION' | 'FINAL';

/** FieldType dos campos de entrega da etapa. */
export type DeliverableFieldKind = 'LINK' | 'FILE' | 'CANVAS' | 'SWOT' | 'TEXT';

/** DeliverableField (somente leitura nesta tela; a edição dos campos é outra task). */
export interface DeliverableField {
  id: number;
  kind: DeliverableFieldKind;
  label: string;
  required: boolean;
  formats: string | null;
  max_size_mb: number | null;
}

/** Stage */
export interface Stage {
  id: number;
  edition_id: number;
  order: number;
  name: string;
  /** Texto para o aluno: o que a etapa pede (#399). */
  description: string;
  kind: StageKind;
  starts_at: string;
  ends_at: string;
  /** Prazo da avaliação dos professores; obrigatório em etapa pontuada (P-19). */
  evaluation_ends_at: string | null;
  scored: boolean;
  max_score: string | null;
  min_evaluations: number;
  submission_fields: DeliverableField[];
  /** Só muda pelo PUT /videos: POST e PATCH da etapa recusam o campo. */
  videos: StageVideo[];
  created_at: string;
  updated_at: string;
}

/** DeliverableFieldWrite — campo de entrega enviado junto com a etapa. */
export interface DeliverableFieldWrite {
  id?: number;
  kind: DeliverableFieldKind;
  label: string;
  required: boolean;
  formats: string | null;
  max_size_mb: number | null;
}

/** StageCreate (POST /api/admin/editions/{edition_id}/stages, x-status: proposed). */
export interface StageCreate {
  order: number;
  name: string;
  description: string;
  kind: StageKind;
  starts_at: string;
  ends_at: string;
  evaluation_ends_at: string | null;
  scored: boolean;
  max_score: string | null;
  /** Só na etapa de entrega; quando enviado, substitui o conjunto de campos. */
  submission_fields?: DeliverableFieldWrite[];
}

/** StageUpdate (PATCH /api/admin/stages/{stage_id}, x-status: proposed). */
export type StageUpdate = Partial<StageCreate>;

/** Criterion: `rubric` guarda a descrição e as faixas de desempenho (ver lib/rubric.ts). */
export interface Criterion {
  id: number;
  edition_id: number;
  name: string;
  rubric: string | null;
  tiebreak_order: number | null;
  created_at: string;
  updated_at: string;
}

export interface CriterionCreate {
  name: string;
  rubric?: string | null;
  tiebreak_order?: number | null;
}

export type CriterionUpdate = Partial<CriterionCreate>;

/** StageCriterion: vínculo do critério com a etapa e sua pontuação máxima. */
export interface StageCriterion {
  id: number;
  criterion: { id: number; name: string };
  max_score: string;
}

/** StageCriteriaUpdate (PUT /api/admin/stages/{stage_id}/criteria): conjunto completo. */
export interface StageCriteriaItem {
  criterion_id: number;
  max_score: string;
}

/* ------------------------------------------------------------------------------------------ */
/* Editais (RF09) — contrato proposto: docs/api/propostas/editais-e-avaliadores.md             */
/* ------------------------------------------------------------------------------------------ */

/* ------------------------------------------------------------------------------------------ */
/* Avaliadores externos (RF11)                                                                 */
/* ------------------------------------------------------------------------------------------ */

/** Convite à edição (proposta). */
export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED';

export interface EvaluatorInvitation {
  status: InvitationStatus;
  sent_at: string;
  responded_at: string | null;
  sent_by: { id: number; name: string } | null;
}

/** EditionEvaluator — vínculo do avaliador externo com a edição. */
export interface EditionEvaluator {
  id: number;
  edition_id: number;
  evaluator: { user_id: number; name: string; email: string; institution: string | null };
  /** null = abrangência em todos os cursos da edição. */
  course: { id: number; name: string } | null;
  created_at: string;
  updated_at: string;
}

/** ExternalEvaluatorCreate — POST /api/auth/external-evaluators. */
export interface ExternalEvaluatorCreate {
  name: string;
  email: string;
  password: string;
  institution: string | null;
}

/** EditionEvaluatorUpdate — PATCH do vínculo. */
export interface EditionEvaluatorUpdate {
  course_id: number | null;
}

/** Edição resumida, como em EditionSummary. */
export interface EditionRef {
  id: number;
  year: number;
  semester: 1 | 2;
  name: string | null;
  status: AdminEditionStatus;
}

/** ExternalEvaluatorAdmin (GET /api/admin/external-evaluators). */
export interface ExternalEvaluator {
  user_id: number;
  name: string;
  email: string;
  active: boolean;
  institution: string | null;
  editions: { edition: EditionRef; course: { id: number; name: string } | null }[];
  created_at: string;
  updated_at: string;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

/** AdminTeamListItem (GET /api/admin/teams). */
export interface AdminTeam {
  id: number;
  edition_id: number;
  name: string;
  code: string;
  status: string;
  situation: string;
  member_count: number;
  project: { id: number; title: string } | null;
}

/** Course (GET /api/admin/courses). */
export interface AdminCourse {
  id: number;
  name: string;
  term_count: number;
  active: boolean;
}

/* --- Equipes e Projetos (admin, RF13) --- */

/** AdminTeamListItem — GET /api/admin/teams. */
export interface AdminTeamListItem {
  id: number;
  edition_id: number;
  name: string;
  code: string;
  status: 'ACTIVE' | 'DISQUALIFIED' | 'DISBANDED';
  situation: 'COMPLETE' | 'INCOMPLETE' | 'REQUIREMENTS_NOT_MET' | null;
  member_count: number;
  project: { id: number; title: string } | null;
}

/** TeamDisqualify — POST /api/admin/teams/{id}/disqualify. */
export interface TeamDisqualifyInput {
  reason: string;
}

/* --- Fase final: formulário dos avaliadores externos e resultado --- */

/** FinalFormWrite — PUT /api/admin/editions/{edition_id}/final-form */
export interface FinalFormWrite {
  title: string | null;
  questions: {
    order: number;
    prompt: string;
    kind: 'SCORE' | 'CONCEPT' | 'TEXT';
    max_score: string | null;
  }[];
}

/** ResultRow */
export interface ResultRow {
  project: { id: number; title: string };
  team: { id: number; name: string; code: string };
  course: { id: number; name: string };
  category: { id: number; name: string } | null;
  /** Decimal em texto, 0 a 10. */
  final_score: string;
  course_rank: number;
  finalist: boolean;
  category_rank: number | null;
  award: 1 | 2 | 3 | null;
}

export type ResultExclusionReason = 'DISQUALIFIED' | 'NO_CHALLENGE' | 'PENDING_SCORE';

/** EditionResults */
export interface EditionResults {
  edition_id: number;
  approved_at: string | null;
  results: ResultRow[];
  excluded: { project_id: number; team_id: number; reason: ResultExclusionReason }[];
}

/* --- Catálogos: cursos e ODS --- */

/** CourseCreate / CourseUpdate */
export interface CourseWrite {
  name: string;
  term_count: number;
  active?: boolean;
}

/** Sdg (catálogo completo, GET /api/admin/sdgs) */
export interface AdminSdg {
  id: number;
  number: number;
  title: string;
  description: string | null;
  icon: string | null;
  active: boolean;
}

/** SdgCreate */
export interface SdgWrite {
  number: number;
  title: string;
  description?: string | null;
  active?: boolean;
}

/** AdminEvaluation — avaliação finalizada, para retificar a nota. */
export interface AdminEvaluation {
  id: number;
  stage: { id: number; name: string };
  teacher: { user_id: number; name: string };
  finalized_at: string;
  items: {
    stage_criterion_id: number;
    criterion_name: string;
    points: string;
    max_score: string;
  }[];
}

/** RectificationWrite */
export interface RectificationWrite {
  stage_criterion_id: number;
  new_points: string;
  reason: string;
}

/** Rectification */
export interface Rectification extends RectificationWrite {
  id: number;
  evaluation_id: number;
  previous_points: string;
  rectified_by: number;
  rectified_at: string;
  stage_score: { value: string | null; evaluation_count: number };
}

/** StageDeadlineExtension */
export interface StageDeadlineExtension {
  id: number;
  stage_id: number;
  previous_ends_at: string;
  ends_at: string;
  previous_evaluation_ends_at: string | null;
  evaluation_ends_at: string | null;
  reason: string;
  granted_by: number;
  granted_at: string;
}

/** DeadlineExtension */
export interface DeadlineExtension {
  id: number;
  team_id: number;
  project_id: number;
  stage_id: number;
  ends_at: string;
  reason: string;
  granted_by: number;
  granted_at: string;
}

/** TiebreakCriterion — `tiebreak_order` nulo: o critério não desempata. */
export interface TiebreakCriterion {
  id: number;
  name: string;
  tiebreak_order: number | null;
}

/** TiebreakChange — uma mudança da ordem, com os nomes da época. */
export interface TiebreakChange {
  changed_by: { user_id: number; name: string };
  created_at: string;
  previous: { id: number; name: string }[];
  current: { id: number; name: string }[];
}

/** Tiebreak (GET) e TiebreakResult (PUT, com `ranking_recalculated`). */
export interface Tiebreak {
  criteria: TiebreakCriterion[];
  history: TiebreakChange[];
}

export interface TiebreakResult extends Tiebreak {
  ranking_recalculated: boolean;
}
