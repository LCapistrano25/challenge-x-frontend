import type { Criterion, Stage, StageCriteriaItem, StageCriterion } from '../types';
import { parseRubric, type Rubric } from './rubric';
import {
  INVALID_POINTS,
  decimalToNumber,
  formatPoints,
  parsePoints,
  toCents,
  toDecimal,
} from './score';
import { sortStages } from './stages';

export const CRITERION_NAME_LIMIT = 150;
/** D-02: o `max_score` do critério na etapa é um peso (padrão 10, até 99,99). */
export const DEFAULT_CRITERION_WEIGHT = 10;
const CRITERION_WEIGHT_LIMIT = 99.99;

/** Critérios vinculados a cada etapa (chave: id da etapa). */
export type StageCriteriaMap = ReadonlyMap<number, readonly StageCriterion[]>;

/** Uma linha da tabela: o critério em uma etapa (ou sem etapa, ainda não vinculado). */
export interface CriterionRow {
  key: string;
  criterion: Criterion;
  rubric: Rubric;
  stage: Stage | null;
  maxScore: number | null;
}

export function buildCriterionRows(
  criteria: readonly Criterion[],
  stages: readonly Stage[],
  stageCriteria: StageCriteriaMap,
): CriterionRow[] {
  const rows: CriterionRow[] = [];
  const linked = new Set<number>();
  for (const stage of sortStages(stages)) {
    for (const item of stageCriteria.get(stage.id) ?? []) {
      const criterion = criteria.find((c) => c.id === item.criterion.id);
      if (!criterion) continue;
      linked.add(criterion.id);
      rows.push({
        key: `${stage.id}-${criterion.id}`,
        criterion,
        rubric: parseRubric(criterion.rubric),
        stage,
        maxScore: decimalToNumber(item.max_score),
      });
    }
  }
  for (const criterion of criteria) {
    if (linked.has(criterion.id)) continue;
    rows.push({
      key: `none-${criterion.id}`,
      criterion,
      rubric: parseRubric(criterion.rubric),
      stage: null,
      maxScore: null,
    });
  }
  return rows;
}

const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Uma linha do catálogo: o critério e as etapas em que ele é usado. */
export interface CatalogRow {
  criterion: Criterion;
  rubric: Rubric;
  stages: Stage[];
}

export function buildCatalogRows(
  criteria: readonly Criterion[],
  stages: readonly Stage[],
  stageCriteria: StageCriteriaMap,
): CatalogRow[] {
  const rows = buildCriterionRows(criteria, stages, stageCriteria);
  return criteria.map((criterion) => ({
    criterion,
    rubric: parseRubric(criterion.rubric),
    stages: rows.flatMap((row) =>
      row.criterion.id === criterion.id && row.stage ? [row.stage] : [],
    ),
  }));
}

/** Busca por nome do critério, sem diferenciar acentos. */
export function searchCatalog(rows: readonly CatalogRow[], search: string) {
  const term = normalize(search.trim());
  return term ? rows.filter((row) => normalize(row.criterion.name).includes(term)) : [...rows];
}

/* ------------------------------------------------------------------------------------------ */
/* Formulário do catálogo: nome e descrição (etapa e peso ficam na avaliação da etapa)        */
/* ------------------------------------------------------------------------------------------ */

export interface CriterionFormValues {
  name: string;
  description: string;
}

export type CriterionFormErrors = Partial<Record<keyof CriterionFormValues, string>>;

export const emptyCriterionForm = (): CriterionFormValues => ({ name: '', description: '' });

export const rowToCriterionForm = (row: CatalogRow): CriterionFormValues => ({
  name: row.criterion.name,
  description: row.rubric.description,
});

/** Nome obrigatório e único na edição. */
export function validateCriterionForm(
  values: CriterionFormValues,
  { criteria, criterionId }: { criteria: readonly Criterion[]; criterionId: number | null },
): CriterionFormErrors {
  const errors: CriterionFormErrors = {};
  const name = values.name.trim();
  if (!name) errors.name = 'Informe o nome do critério.';
  else if (name.length > CRITERION_NAME_LIMIT) {
    errors.name = `Use até ${CRITERION_NAME_LIMIT} caracteres.`;
  } else if (criteria.some((c) => c.id !== criterionId && normalize(c.name) === normalize(name))) {
    errors.name = 'Já existe critério com este nome na edição.';
  }
  return errors;
}

/* ------------------------------------------------------------------------------------------ */
/* Avaliação da etapa: critérios e pesos                                                      */
/* ------------------------------------------------------------------------------------------ */

/** Peso do critério na etapa (D-02): maior que zero e até 99,99. */
export function validateWeight(text: string): string | undefined {
  if (text.trim() === '') return 'Informe o peso.';
  const points = parsePoints(text);
  if (points === null) return INVALID_POINTS;
  if (points <= 0) return 'Use um número maior que zero.';
  if (points > CRITERION_WEIGHT_LIMIT) return `Use até ${formatPoints(CRITERION_WEIGHT_LIMIT)}.`;
  return undefined;
}

/**
 * Quanto cada critério vale em pontos da etapa: peso ÷ soma dos pesos × valor da etapa
 * (a mesma conta do backend, recalculate_stage_score). Peso inválido conta como zero.
 */
export function weightShares(weights: readonly string[], stagePoints: number): number[] {
  const values = weights.map((weight) => (validateWeight(weight) ? 0 : parsePoints(weight)!));
  const sum = values.reduce((total, value) => total + value, 0);
  return values.map((value) => (sum > 0 ? (value / sum) * stagePoints : 0));
}

/** Nota da etapa numa avaliação: soma das notas ÷ soma dos pesos × valor da etapa. */
export function stageGrade(grades: readonly number[], weights: readonly number[], points: number) {
  const max = weights.reduce((total, value) => total + value, 0);
  const sum = grades.reduce((total, value) => total + value, 0);
  return max > 0 ? (sum / max) * points : 0;
}

const toItems = (items: readonly StageCriterion[]) =>
  items.map((item) => ({ criterion_id: item.criterion.id, max_score: item.max_score }));

/** Critérios escolhidos na avaliação da etapa: os vinculados mantêm o peso; os novos entram com o padrão. */
export function planStageCriteria(
  selectedIds: readonly number[],
  current: readonly StageCriterion[],
): StageCriteriaItem[] {
  const kept = current.filter((item) => selectedIds.includes(item.criterion.id));
  const added = selectedIds.filter((id) => !kept.some((item) => item.criterion.id === id));
  return [
    ...toItems(kept),
    ...added.map((id) => ({ criterion_id: id, max_score: toDecimal(DEFAULT_CRITERION_WEIGHT) })),
  ];
}

/** Mesmos critérios e pontos? (evita PUT desnecessário) */
export function sameStageCriteria(
  items: readonly StageCriteriaItem[],
  current: readonly StageCriterion[],
): boolean {
  if (items.length !== current.length) return false;
  return items.every((item) => {
    const match = current.find((c) => c.criterion.id === item.criterion_id);
    return (
      match !== undefined &&
      toCents(decimalToNumber(match.max_score) ?? 0) ===
        toCents(decimalToNumber(item.max_score) ?? 0)
    );
  });
}
