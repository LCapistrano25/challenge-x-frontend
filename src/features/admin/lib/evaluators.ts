import type { EditionEvaluator } from '../types';

export const EVALUATORS_PATH = '/admin/avaliadores';

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

export const sortEvaluators = (items: readonly EditionEvaluator[]) =>
  [...items].sort((a, b) => a.evaluator.name.localeCompare(b.evaluator.name, 'pt-BR'));

/** Busca por nome, organização ou e-mail. */
export function filterEvaluators(items: readonly EditionEvaluator[], search: string) {
  const term = normalize(search);
  return items.filter(({ evaluator }) =>
    [evaluator.name, evaluator.institution ?? '', evaluator.email].some((text) =>
      normalize(text).includes(term),
    ),
  );
}

export interface EvaluatorFormValues {
  name: string;
  email: string;
  password: string;
  institution: string;
  editionId: string;
  courseId: string;
}

export type EvaluatorFormErrors = Partial<Record<keyof EvaluatorFormValues, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEvaluatorForm(values: EvaluatorFormValues): EvaluatorFormErrors {
  const errors: EvaluatorFormErrors = {};
  if (!values.name.trim()) errors.name = 'Informe o nome completo.';
  const email = values.email.trim();
  if (!email) errors.email = 'Informe o e-mail.';
  else if (!EMAIL.test(email))
    errors.email = 'Informe um e-mail válido, ex.: nome@instituicao.org.';
  if (!values.password) errors.password = 'Informe a senha inicial.';
  if (!values.editionId) errors.editionId = 'Selecione a edição.';
  return errors;
}
