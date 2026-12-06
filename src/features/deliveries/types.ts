import type { CanvasContent, SwotContent } from '@/features/projects';

/**
 * Envio de entrega (task #13 + Canvas/SWOT).
 * POST /api/projects/{project_id}/stages/{stage_id}/versions:
 * - JSON quando não há arquivos;
 * - multipart/form-data com `items` (JSON), `files[]` e `notes` quando há arquivos.
 */

export type DeliverableSubmissionItem =
  | { field_id: number; link: string }
  | { field_id: number; file_index: number }
  | { field_id: number; content: CanvasContent | SwotContent }
  | { field_id: number; text: string };

export interface DeliverableSubmissionJson {
  items: Exclude<DeliverableSubmissionItem, { file_index: number }>[];
  notes?: string;
}

/** Preenchimento da tela "Enviar entrega", por campo da etapa. */
export interface DeliveryFormValues {
  files: Record<number, File | null>;
  links: Record<number, string>;
  canvas?: Record<number, CanvasContent>;
  swot?: Record<number, SwotContent>;
  /** Texto dos campos TEXT (#399). */
  texts?: Record<number, string>;
  notes: string;
}

/** Erros por campo (chave = id do campo) e da observação. */
export type DeliveryFormErrors = Partial<Record<number | 'notes', string>>;

// ---- Painel de acompanhamento do professor (RF37) ----

/** DeliverableStatus — derivado da entrega (P-27). */
export type DeliverableStatus = 'NOT_SUBMITTED' | 'SUBMITTED' | 'NOT_DELIVERED';

/** MyEvaluationStatus — avaliação do professor autenticado para o projeto na etapa. */
export type MyEvaluationStatus = 'NOT_STARTED' | 'DRAFT' | 'FINALIZED';

/** TeamStatus */
type TeamStatus = 'ACTIVE' | 'DISQUALIFIED' | 'DISBANDED';

/** TeacherProjectRow — item de GET /api/teacher/projects (uma linha por projeto e etapa). */
export interface TeacherProjectRow {
  project: { id: number; title: string };
  team: { id: number; name: string; code: string };
  team_status: TeamStatus;
  challenge_course: { id: number; name: string };
  stage: { id: number; name: string; order: number };
  deliverable_status: DeliverableStatus;
  /** Avaliações finalizadas na etapa. */
  evaluation_count: number;
  min_evaluations: number;
  my_evaluation_status: MyEvaluationStatus;
}

/** Situação exibida no painel, derivada de `deliverable_status` e `my_evaluation_status`. */
export type DeliveryStatus = 'PENDING_EVALUATION' | 'EVALUATED' | 'NOT_SUBMITTED' | 'NOT_DELIVERED';

// ---- Avaliação da etapa pelo professor (RF38) ----

/** EvaluationStatus */
export type EvaluationStatus = 'DRAFT' | 'FINALIZED';

/** EvaluationItem — pontos em decimal como texto ("1.25"). */
export interface EvaluationItem {
  stage_criterion_id: number;
  points: string;
  comment: string | null;
}

/** Evaluation — resposta do PUT e `evaluation` do formulário. */
export interface Evaluation {
  id: number;
  project_id: number;
  stage_id: number;
  status: EvaluationStatus;
  comment: string | null;
  items: EvaluationItem[];
  /** Soma dos pontos dos itens. */
  total: string;
  created_at: string;
  finalized_at: string | null;
}

/** Critério da etapa no formulário de avaliação. */
export interface EvaluationCriterion {
  stage_criterion_id: number;
  criterion: { id: number; name: string; rubric: string | null };
  max_score: string;
}

/** EvaluationForm — GET /api/projects/{project_id}/stages/{stage_id}/evaluation */
export interface EvaluationForm {
  project: { id: number; title: string };
  stage: { id: number; name: string; max_score: string };
  criteria: EvaluationCriterion[];
  evaluation: Evaluation | null;
}

/** EvaluationWrite — PUT …/evaluation (FINALIZED exige todos os critérios e é imutável). */
export interface EvaluationWrite {
  status: EvaluationStatus;
  comment?: string | null;
  items: { stage_criterion_id: number; points: string; comment?: string | null }[];
}
