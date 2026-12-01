import type { BadgeTone } from '@/shared/ui';
import type {
  FinalEvaluation,
  FinalEvaluationStatus,
  FinalEvaluationWrite,
  FinalQuestion,
} from '../types';

export const finalistPath = (projectId: number) => `/avaliador/projetos/${projectId}`;
export const evaluatePath = (projectId: number) => `/avaliador/projetos/${projectId}/avaliar`;

export const FINALIST_STATUS: Record<FinalEvaluationStatus, { label: string; tone: BadgeTone }> = {
  PENDING: { label: 'Pendente', tone: 'progress' },
  EVALUATED: { label: 'Enviada', tone: 'success' },
};

/** Resposta digitada por pergunta: nota (SCORE) ou texto (CONCEPT/TEXT). */
export type FinalAnswers = Record<number, string>;

export function answersFrom(evaluation: FinalEvaluation | null): FinalAnswers {
  return Object.fromEntries(
    (evaluation?.answers ?? []).map((a) => [
      a.question_id,
      (a.kind === 'SCORE' ? a.value : a.text) ?? '',
    ]),
  );
}

const SCORE_PATTERN = /^\d{1,3}(\.\d{1,2})?$/;

/** Aceita vírgula decimal ("8,5") e devolve o decimal do contrato ("8.5"). */
export const normalizeScore = (raw: string) => raw.trim().replace(',', '.');

/**
 * Erros por pergunta. No rascunho só valida o que foi preenchido; ao finalizar, todas as
 * perguntas são obrigatórias (regra do PUT: EVALUATED exige todas as respostas).
 */
export function validateAnswers(
  questions: FinalQuestion[],
  answers: FinalAnswers,
  finalize: boolean,
): Record<number, string> {
  const errors: Record<number, string> = {};
  for (const q of questions) {
    const raw = (answers[q.id] ?? '').trim();
    if (!raw) {
      if (finalize) errors[q.id] = q.kind === 'SCORE' ? 'Informe a nota.' : 'Preencha a resposta.';
      continue;
    }
    if (q.kind !== 'SCORE') continue;
    const value = normalizeScore(raw);
    const max = Number(q.max_score ?? 0);
    if (!SCORE_PATTERN.test(value) || Number(value) > max) {
      errors[q.id] =
        `Informe uma nota de 0 a ${max.toLocaleString('pt-BR')}, com até 2 casas decimais.`;
    }
  }
  return errors;
}

export function toFinalEvaluationWrite(
  questions: FinalQuestion[],
  answers: FinalAnswers,
  comment: string,
  finalize: boolean,
): FinalEvaluationWrite {
  return {
    status: finalize ? 'EVALUATED' : 'PENDING',
    comment: comment.trim() || null,
    answers: questions.flatMap((q): FinalEvaluationWrite['answers'] => {
      const raw = (answers[q.id] ?? '').trim();
      if (!raw) return [];
      return q.kind === 'SCORE'
        ? [{ question_id: q.id, value: normalizeScore(raw), text: null }]
        : [{ question_id: q.id, value: null, text: raw }];
    }),
  };
}
