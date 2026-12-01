import type { FinalForm, FinalQuestionKind } from '@/features/evaluations';
import type { FinalFormWrite } from '../types';
import { INVALID_POINTS, decimalToNumber, formatPoints, parsePoints, toDecimal } from './score';

export const QUESTION_KIND_OPTIONS: { value: FinalQuestionKind; label: string }[] = [
  { value: 'SCORE', label: 'Nota' },
  { value: 'CONCEPT', label: 'Conceito' },
  { value: 'TEXT', label: 'Texto' },
];

export interface QuestionDraft {
  /** Identificador local, estável enquanto a pergunta é editada. */
  key: number;
  prompt: string;
  kind: FinalQuestionKind;
  maxScore: string;
}

export interface FinalFormDraft {
  title: string;
  questions: QuestionDraft[];
}

export type QuestionErrors = Record<number, { prompt?: string; maxScore?: string }>;

export function formToDraft(form: FinalForm | null): FinalFormDraft {
  const questions = [...(form?.questions ?? [])].sort((a, b) => a.order - b.order);
  return {
    title: form?.title ?? '',
    questions: questions.map((question) => {
      const max = decimalToNumber(question.max_score);
      return {
        key: question.id,
        prompt: question.prompt,
        kind: question.kind,
        maxScore: max === null ? '' : formatPoints(max),
      };
    }),
  };
}

/** Só aparecem no resultado as perguntas com algum erro. */
export function validateFinalForm({ questions }: FinalFormDraft): QuestionErrors {
  const errors: QuestionErrors = {};
  for (const question of questions) {
    const found: QuestionErrors[number] = {};
    if (!question.prompt.trim()) found.prompt = 'Informe o enunciado.';
    if (question.kind === 'SCORE') {
      const max = parsePoints(question.maxScore);
      if (!question.maxScore.trim()) found.maxScore = 'Informe a nota máxima.';
      else if (max === null) found.maxScore = INVALID_POINTS;
      else if (max <= 0) found.maxScore = 'Use um número maior que zero.';
    }
    if (found.prompt || found.maxScore) errors[question.key] = found;
  }
  return errors;
}

/** Corpo do PUT: o conjunto completo, numerado na ordem da tela. */
export function toFinalFormWrite({ title, questions }: FinalFormDraft): FinalFormWrite {
  return {
    title: title.trim() || null,
    questions: questions.map((question, index) => ({
      order: index + 1,
      prompt: question.prompt.trim(),
      kind: question.kind,
      max_score: question.kind === 'SCORE' ? toDecimal(parsePoints(question.maxScore) ?? 0) : null,
    })),
  };
}
