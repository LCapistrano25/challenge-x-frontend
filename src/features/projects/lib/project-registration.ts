import type { SelectOption } from '@/shared/ui';
import { getApiError, getFieldErrors } from '@/shared/lib/api-error';
import type {
  EligibleChallenge,
  Project,
  ProjectCategory,
  ProjectDraft,
  ProjectOptions,
  ProjectTextField,
  ProjectWrite,
} from '../types';

/* --- Limites --- */

export const PROJECT_TITLE_MAX = 200;
export const PROJECT_SUMMARY_MAX = 1000;
export const PROJECT_TEXT_MAX = 1000;
export const PROJECT_URL_MAX = 1000;
export const PROJECT_SHORT_MAX = 200;
export const PROJECT_ADVISOR_MAX = 150;

/* --- Formulário --- */

export interface ProjectFormValues {
  title: string;
  categoryId: string;
  challengeId: string;
  summary: string;
  problem: string;
  objective: string;
  methodology: string;
  targetAudience: string;
  location: string;
  advisorName: string;
  advisorEmail: string;
  referenceUrl: string;
  /** Declaração de aceite (pedida enquanto o projeto não tiver o registro). */
  accepted: boolean;
}

export type ProjectFormField = Exclude<keyof ProjectFormValues, 'accepted'>;
export type ProjectFormErrors = Partial<Record<keyof ProjectFormValues, string>>;

export const EMPTY_PROJECT_FORM: ProjectFormValues = {
  title: '',
  categoryId: '',
  challengeId: '',
  summary: '',
  problem: '',
  objective: '',
  methodology: '',
  targetAudience: '',
  location: '',
  advisorName: '',
  advisorEmail: '',
  referenceUrl: '',
  accepted: false,
};

/** Campos obrigatórios para cadastrar segundo o contrato (desafio -> dados -> categoria). */
const REQUIRED: [ProjectFormField, string][] = [
  ['challengeId', 'Selecione o Objetivo de Desenvolvimento Sustentável.'],
  ['title', 'Informe o título do projeto.'],
  ['summary', 'Escreva o resumo da proposta.'],
  ['categoryId', 'Selecione o eixo temático.'],
];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Regras que valem também para o rascunho: tamanho e formato do que foi preenchido. */
function validateFormat(values: ProjectFormValues): ProjectFormErrors {
  const errors: ProjectFormErrors = {};
  const email = values.advisorEmail.trim();
  const url = values.referenceUrl.trim();

  if (values.title.trim().length > PROJECT_TITLE_MAX)
    errors.title = `O título deve ter até ${PROJECT_TITLE_MAX} caracteres.`;
  if (values.summary.trim().length > PROJECT_SUMMARY_MAX)
    errors.summary = 'O resumo deve ter até 1.000 caracteres.';
  for (const field of ['problem', 'objective', 'methodology'] as const) {
    if (values[field].trim().length > PROJECT_TEXT_MAX)
      errors[field] = 'O texto deve ter até 1.000 caracteres.';
  }
  for (const field of ['targetAudience', 'location'] as const) {
    if (values[field].trim().length > PROJECT_SHORT_MAX)
      errors[field] = `O texto deve ter até ${PROJECT_SHORT_MAX} caracteres.`;
  }
  if (values.advisorName.trim().length > PROJECT_ADVISOR_MAX)
    errors.advisorName = `O nome deve ter até ${PROJECT_ADVISOR_MAX} caracteres.`;
  if (email && !EMAIL.test(email)) errors.advisorEmail = 'Informe um e-mail válido.';
  if (url && (!isValidUrl(url) || url.length > PROJECT_URL_MAX))
    errors.referenceUrl = 'Informe um link válido, começando com http:// ou https://.';

  return errors;
}

/** Desafio e categoria: depois da formação ficam travados e não são exigidos. */
const SELECTION: ProjectFormField[] = ['challengeId', 'categoryId'];

/** Validação do envio: obrigatórios, formatos e a declaração, se ainda não registrada. */
export function validateProjectForm(
  values: ProjectFormValues,
  declarationRegistered = false,
  textsOnly = false,
): ProjectFormErrors {
  const errors = validateFormat(values);
  for (const [field, message] of REQUIRED) {
    if (textsOnly && SELECTION.includes(field)) continue;
    if (!values[field].trim()) errors[field] = message;
  }
  if (!declarationRegistered && !values.accepted)
    errors.accepted = 'Confirme a declaração para salvar o projeto.';
  return errors;
}

/** Ordem dos campos na tela (desafio -> dados -> categoria), para focar o primeiro erro. */
export const FIELD_ORDER: (keyof ProjectFormValues)[] = [
  'challengeId',
  'title',
  'summary',
  'objective',
  'categoryId',
  'problem',
  'methodology',
  'targetAudience',
  'location',
  'advisorName',
  'advisorEmail',
  'referenceUrl',
  'accepted',
];

export const firstInvalidField = (errors: ProjectFormErrors) =>
  FIELD_ORDER.find((field) => errors[field]);

/* --- Conversão para o contrato --- */

const text = (value: string) => value.trim();

/** Corpo dos 3 passos da API a partir do formulário já validado. */
export function toProjectWrite(values: ProjectFormValues): ProjectWrite {
  return {
    challenge_id: Number(values.challengeId),
    category_id: Number(values.categoryId),
    title: text(values.title),
    summary: text(values.summary),
    objective: text(values.objective),
    problem: text(values.problem),
    methodology: text(values.methodology),
    target_audience: text(values.targetAudience),
    location: text(values.location),
    advisor_name: text(values.advisorName),
    advisor_email: text(values.advisorEmail),
    reference_url: text(values.referenceUrl),
    ...(values.accepted && { accept_declaration: true }),
  };
}

/** Projeto incompleto segundo o contrato (sem desafio, título, resumo ou categoria). */
export function isProjectIncomplete(project: Project | null | undefined): boolean {
  if (!project) return true;
  return (
    project.challenge === null ||
    project.title === '' ||
    project.summary === '' ||
    project.category === null
  );
}

/** Só o eixo falta: com a escolha travada, a liderança ainda consegue editar os textos. */
export const isMissingOnlyCategory = (project: Project) =>
  project.challenge !== null &&
  project.title !== '' &&
  project.summary !== '' &&
  project.category === null;

/** Dados do projeto cadastrado no formato do rascunho, para preencher a edição. */
export function projectToDraft(project: Project): ProjectDraft {
  return {
    challenge_id: project.challenge?.id ?? null,
    category_id: project.category?.id ?? null,
    title: project.title,
    summary: project.summary,
    objective: project.objective,
    problem: project.problem,
    methodology: project.methodology,
    target_audience: project.target_audience,
    location: project.location,
    advisor_name: project.advisor_name,
    advisor_email: project.advisor_email,
    reference_url: project.reference_url,
  };
}

/**
 * Preenche o formulário com o rascunho salvo. Desafio e categoria que deixaram de ser elegíveis
 * voltam vazios para a liderança escolher de novo.
 */
export function fromProjectDraft(
  draft: ProjectDraft | null | undefined,
  options?: { challenges: EligibleChallenge[]; categories: ProjectCategory[] },
): ProjectFormValues {
  if (!draft) return EMPTY_PROJECT_FORM;
  const eligible = (id: number | null | undefined, list?: { id: number }[]) =>
    id != null && (!list || list.some((item) => item.id === id)) ? String(id) : '';
  return {
    ...EMPTY_PROJECT_FORM,
    title: draft.title ?? '',
    categoryId: eligible(draft.category_id, options?.categories),
    challengeId: eligible(draft.challenge_id, options?.challenges),
    summary: draft.summary ?? '',
    problem: draft.problem ?? '',
    objective: draft.objective ?? '',
    methodology: draft.methodology ?? '',
    targetAudience: draft.target_audience ?? '',
    location: draft.location ?? '',
    advisorName: draft.advisor_name ?? '',
    advisorEmail: draft.advisor_email ?? '',
    referenceUrl: draft.reference_url ?? '',
  };
}

/** Com a escolha travada, o desafio e a categoria salvos aparecem mesmo fora das opções. */
export function withSavedSelection(options: ProjectOptions, project: Project): ProjectOptions {
  const { challenge, category } = project;
  return {
    challenges:
      challenge && !options.challenges.some((item) => item.id === challenge.id)
        ? [...options.challenges, challenge]
        : options.challenges,
    categories:
      category && !options.categories.some((item) => item.id === category.id)
        ? [...options.categories, { ...category, description: null }]
        : options.categories,
  };
}

/* --- Rótulos do histórico --- */

export const PROJECT_TEXT_LABEL: Record<ProjectTextField, string> = {
  title: 'Título do projeto',
  summary: 'Resumo da proposta',
  objective: 'Objetivo geral',
  problem: 'Problema identificado',
  methodology: 'Metodologia e plano de desenvolvimento',
  target_audience: 'Público beneficiado',
  location: 'Local de aplicação',
  advisor_name: 'Docente orientadora',
  advisor_email: 'E-mail da orientadora',
  reference_url: 'Link de referência',
};

/* --- Opções dos selects --- */

/** "Eixo temático" = categorias ativas da edição. */
export const toCategoryOptions = (categories: ProjectCategory[]): SelectOption[] =>
  categories.map((category) => ({ value: String(category.id), label: category.name }));

function truncateDescription(description: string, max = 60): string {
  const trimmed = description.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1).trimEnd()}…`;
}

/**
 * O projeto tem uma única ODS, que vem do desafio escolhido (RF29). Quando dois desafios têm
 * a mesma ODS, a descrição do desafio diferencia as opções.
 */
export function toSdgOptions(challenges: EligibleChallenge[]): SelectOption[] {
  const perSdg = new Map<number, number>();
  for (const challenge of challenges)
    perSdg.set(challenge.sdg.id, (perSdg.get(challenge.sdg.id) ?? 0) + 1);

  return [...challenges]
    .sort(
      (a, b) => a.sdg.number - b.sdg.number || a.description.localeCompare(b.description, 'pt-BR'),
    )
    .map((challenge) => {
      const sdg = `ODS ${challenge.sdg.number} · ${challenge.sdg.title} (${challenge.course.name})`;
      const shared = (perSdg.get(challenge.sdg.id) ?? 0) > 1;
      const summary = truncateDescription(challenge.description);
      return {
        value: String(challenge.id),
        label: shared && summary ? `${sdg} — ${summary}` : sdg,
      };
    });
}

/* --- Textos --- */

export function describeTeamComposition(courses: string[], memberCount: number) {
  const unique = [...new Set(courses)];
  const names =
    unique.length <= 1
      ? (unique[0] ?? '')
      : `${unique.slice(0, -1).join(', ')} e ${unique[unique.length - 1]}`;
  const members = `${memberCount} ${memberCount === 1 ? 'integrante' : 'integrantes'}`;
  return names ? `${members} · ${names}` : members;
}

/* --- Erros da API --- */

const ERROR_MESSAGE: Record<string, string> = {
  formation_closed: 'O prazo de cadastro do projeto está encerrado.',
  project_editing_closed: 'O prazo para editar o projeto terminou.',
  team_disqualified: 'A equipe está desclassificada e não pode alterar o projeto.',
  project_title_taken: 'Já existe um projeto com este título nesta edição.',
  challenge_not_eligible: 'Esta ODS não está disponível para os cursos da equipe.',
  challenge_not_selected: 'Selecione o desafio antes de preencher os dados do projeto.',
  project_not_found: 'Selecione o desafio antes de escolher o eixo temático.',
  category_not_available: 'Este eixo temático não está disponível na edição.',
  not_team_leader: 'Somente a liderança da equipe pode cadastrar o projeto.',
  forbidden: 'Somente a liderança da equipe pode cadastrar o projeto.',
};

/** Erros que pertencem a um campo e aparecem abaixo dele. */
const FIELD_ERROR: Record<string, keyof ProjectFormValues> = {
  project_title_taken: 'title',
  challenge_not_eligible: 'challengeId',
  challenge_not_selected: 'challengeId',
  category_not_available: 'categoryId',
};

export function describeProjectError(error: unknown, fallback: string) {
  const apiError = getApiError(error);
  if (!apiError) return fallback;
  return ERROR_MESSAGE[apiError.code] ?? apiError.message ?? fallback;
}

/** Campo do formulário ligado ao erro da API, quando houver. */
export function projectErrorField(error: unknown): keyof ProjectFormValues | null {
  const code = getApiError(error)?.code;
  return (code && FIELD_ERROR[code]) || null;
}

/** Nome do campo na API (`error.details`) -> campo do formulário. */
const API_FIELD: Record<string, keyof ProjectFormValues> = {
  title: 'title',
  summary: 'summary',
  objective: 'objective',
  problem: 'problem',
  methodology: 'methodology',
  target_audience: 'targetAudience',
  location: 'location',
  advisor_name: 'advisorName',
  advisor_email: 'advisorEmail',
  reference_url: 'referenceUrl',
  accept_declaration: 'accepted',
};

/** Erros de validação da API, para aparecerem abaixo de cada campo. */
export function projectDetailErrors(error: unknown): ProjectFormErrors {
  return Object.fromEntries(
    Object.entries(getFieldErrors(error)).flatMap(([name, message]) =>
      API_FIELD[name] ? [[API_FIELD[name], message]] : [],
    ),
  );
}

const CLOSING_CODES = ['formation_closed', 'project_editing_closed', 'team_disqualified'] as const;
export type ProjectClosingCode = (typeof CLOSING_CODES)[number];

/** Recusa da API que muda o que a tela ainda pode salvar. */
export const projectClosingCode = (error: unknown): ProjectClosingCode | undefined =>
  CLOSING_CODES.find((code) => code === getApiError(error)?.code);
