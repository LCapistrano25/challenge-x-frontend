import type { PublicProject } from '@/features/public-panel';

/**
 * Tipos da avaliação de membro pelo líder (task #14), espelhando docs/api/openapi.yaml
 * (snake_case). O envio usa o contrato confirmado de observações sobre integrantes (RF33);
 * o resumo do que já foi enviado é PROPOSTA (ver api/README.md).
 */

/** MemberNoteCreate — POST /api/teams/{team_id}/member-notes */
export interface MemberNoteCreate {
  /** Vínculo (team_member) avaliado. */
  member_id: number;
  /** Texto da observação (minLength 1). Leva as notas dos critérios e o comentário. */
  text: string;
}

/** MemberNoteCreated — não retorna o conteúdo: o líder não pode visualizá-lo (RF33). */
export interface MemberNoteCreated {
  id: number;
  created_at: string;
}

/**
 * Envio feito nesta sessão (montado com a resposta do POST, sem conteúdo — RF33). Alimenta a
 * situação "Enviada" e o contador "X de Y avaliações enviadas"; o contrato não tem resumo.
 */
export interface MemberNoteSummary {
  member_id: number;
  /** Último envio (ISO 8601). */
  created_at: string;
}

/** Critérios do formulário. Exemplos do protótipo: confirmar com a equipe de requisitos. */
export type MemberCriterionId = 'COMMITMENT' | 'COLLABORATION' | 'COMMUNICATION' | 'CONTRIBUTION';

/** Nota de 1 a 5 (1 · Muito baixa … 5 · Excelente). */
export type MemberScore = 1 | 2 | 3 | 4 | 5;

/** Rascunho local da avaliação de um integrante (não é enviado até "Enviar avaliação"). */
export interface MemberEvaluationDraft {
  scores: Partial<Record<MemberCriterionId, MemberScore>>;
  comment: string;
}

/** Situação exibida na lista (Figma: Não iniciada · Em preenchimento · Enviada). */
export type MemberEvaluationStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'SENT';

/* --- Notas da equipe (RF32) — GET /api/projects/{project_id}/scores --- */

/** ScoreStatus — situação da nota consolidada da etapa (enum score_status). */
/** ScoreStatus — situação da nota consolidada da etapa. */
export type ScoreStatus = 'PENDING' | 'DEFINITIVE' | 'ZERO_NO_SUBMISSION';

/** StageScoreDetail — nota, médias por critério e feedbacks de uma etapa pontuada. */
export interface StageScoreDetail {
  stage: { id: number; name: string; order: number };
  /** Pontos que a etapa vale ("3.00"). */
  max_score: string;
  status: ScoreStatus;
  /** Média das avaliações finalizadas; exibida quando DEFINITIVE. Zero sem entrega no prazo. */
  value: string | null;
  evaluation_count: number;
  min_evaluations: number;
  deliverable_status: 'NOT_SUBMITTED' | 'SUBMITTED' | 'NOT_DELIVERED';
  criteria: {
    criterion: { id: number; name: string };
    max_score: string;
    average: string | null;
  }[];
  feedback: {
    comment: string | null;
    items: { criterion_name: string; points: string; comment: string | null }[];
  }[];
}

/** FinalFeedback — parecer final de um avaliador externo; `reviewer_name` só vai para o admin. */
export interface FinalFeedback {
  comment: string;
  finalized_at: string;
  reviewer_name: string | null;
}

/** ProjectScores */
export interface ProjectScores {
  project: { id: number; title: string };
  stages: StageScoreDetail[];
}

// ---------------------------------------------------------------------------------------------
// Avaliação final pelo avaliador externo (tasks #17–#19): /api/evaluator/finalists…
// ---------------------------------------------------------------------------------------------

/** FinalEvaluationStatus */
export type FinalEvaluationStatus = 'PENDING' | 'EVALUATED';

/** QuestionType — tipo de pergunta do formulário final. */
export type FinalQuestionKind = 'SCORE' | 'CONCEPT' | 'TEXT';

/** FinalistRow — item de GET /api/evaluator/finalists */
export interface FinalistRow {
  project: PublicProject;
  team: { id: number; name: string; code: string };
  my_evaluation_status: FinalEvaluationStatus;
}

/** FinalQuestion */
export interface FinalQuestion {
  id: number;
  order: number;
  prompt: string;
  kind: FinalQuestionKind;
  /** Decimal em texto (só SCORE). */
  max_score: string | null;
}

/** FinalForm */
export interface FinalForm {
  id: number;
  edition_id: number;
  title: string | null;
  published: boolean;
  questions: FinalQuestion[];
  created_at: string;
  updated_at: string;
}

/** FinalAnswer */
export interface FinalAnswer {
  question_id: number;
  kind: FinalQuestionKind;
  value: string | null;
  text: string | null;
}

/** FinalEvaluation */
export interface FinalEvaluation {
  id: number;
  status: FinalEvaluationStatus;
  comment: string | null;
  answers: FinalAnswer[];
  finalized_at: string | null;
  created_at: string;
  updated_at: string;
}

/** FinalEvaluationForm — GET /api/evaluator/finalists/{project_id}/final-evaluation */
export interface FinalEvaluationForm {
  project: PublicProject;
  form: FinalForm;
  evaluation: FinalEvaluation | null;
}

/** FinalEvaluationWrite — PUT …/final-evaluation (PENDING = rascunho, EVALUATED = finaliza). */
export interface FinalEvaluationWrite {
  status: FinalEvaluationStatus;
  comment?: string | null;
  answers: { question_id: number; value?: string | null; text?: string | null }[];
}
