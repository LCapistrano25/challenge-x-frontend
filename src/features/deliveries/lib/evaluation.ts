import type { StageDeliverable } from '@/features/projects';
import type { EvaluationCriterion, EvaluationForm, EvaluationWrite } from '../types';

const round2 = (value: number) => Math.round(value * 100) / 100;

/** Aceita "1,5" e "1.5". Devolve `null` para vazio ou formato inválido. */
export function parseScore(raw: string): number | null {
  const text = raw.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  return Number(text);
}

/** "1,5", "2,0", "8,25" (pt-BR, de 1 a 2 casas). */
export function formatScore(value: number): string {
  return value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

export const formatTotal = (total: number, max: number) =>
  `${formatScore(total)} / ${formatScore(max)}`;

/** Chave do critério nos mapas de notas e erros. */
export const criterionKey = (criterion: EvaluationCriterion) =>
  String(criterion.stage_criterion_id);

/** Erros por critério (chave = `criterionKey`). Mapa vazio = pode publicar. */
export function validateScores(
  criteria: EvaluationCriterion[],
  values: Record<string, string>,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const criterion of criteria) {
    const key = criterionKey(criterion);
    const raw = values[key] ?? '';
    const max = Number(criterion.max_score);
    if (raw.trim() === '') {
      errors[key] = 'Informe a nota.';
      continue;
    }
    const score = parseScore(raw);
    if (score === null) errors[key] = 'Use um número, ex.: 1,5.';
    else if (score > max) errors[key] = `A nota máxima é ${formatScore(max)}.`;
  }
  return errors;
}

/** Soma só as notas válidas, para o total acompanhar a digitação sem quebrar. */
export function totalScore(criteria: EvaluationCriterion[], values: Record<string, string>) {
  return round2(
    criteria.reduce((sum, criterion) => {
      const score = parseScore(values[criterionKey(criterion)] ?? '');
      return score !== null && score <= Number(criterion.max_score) ? sum + score : sum;
    }, 0),
  );
}

export const maxTotal = (criteria: EvaluationCriterion[]) =>
  round2(criteria.reduce((sum, criterion) => sum + Number(criterion.max_score), 0));

/** Nota da etapa (D-02): (soma dos pontos / soma dos máximos) × valor da etapa. */
export function stageGrade(total: number, criteria: EvaluationCriterion[], stageMax: number) {
  // Em centésimos: 29/40 × 3 em ponto flutuante daria 2,17; o back-end (Decimal) dá 2,18.
  const cents = (value: number) => Math.round(value * 100);
  const max = cents(maxTotal(criteria));
  return max > 0 ? Math.round((cents(total) * cents(stageMax)) / max) / 100 : 0;
}

/** Notas já salvas (ou vazias) no formato digitado, por critério. */
export function initialValues(form: EvaluationForm): Record<string, string> {
  return Object.fromEntries(
    form.criteria.map((criterion) => {
      const item = form.evaluation?.items.find(
        (i) => i.stage_criterion_id === criterion.stage_criterion_id,
      );
      return [criterionKey(criterion), item ? formatScore(Number(item.points)) : ''];
    }),
  );
}

/** Corpo do PUT: um item por critério (no rascunho, só os preenchidos), pontos em decimal. */
export function toEvaluationWrite(
  criteria: EvaluationCriterion[],
  values: Record<string, string>,
  comment: string,
  status: EvaluationWrite['status'] = 'FINALIZED',
): EvaluationWrite {
  const text = comment.trim();
  const filled = (criterion: EvaluationCriterion) =>
    status === 'FINALIZED' || parseScore(values[criterionKey(criterion)] ?? '') !== null;
  return {
    status,
    // Sem comentário, o campo é omitido: o back-end hoje recusa `null` (o contrato aceita).
    ...(text && { comment: text }),
    items: criteria.filter(filled).map((criterion) => ({
      stage_criterion_id: criterion.stage_criterion_id,
      points: String(parseScore(values[criterionKey(criterion)] ?? '') ?? 0),
    })),
  };
}

/** "1,8 MB", "124 KB". */
export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

const pad = (value: number) => String(value).padStart(2, '0');

/** "06/10/2026 às 14h32" a partir de ISO 8601. */
export function formatSentAt(iso: string): string {
  const date = new Date(iso);
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} às ${pad(date.getHours())}h${pad(date.getMinutes())}`;
}

/** "07/10/2026" a partir de AAAA-MM-DD (sem deslocar o dia por fuso). */
export function formatDateOnly(dateOnly: string): string {
  const [year, month, day] = dateOnly.split('-');
  return `${day}/${month}/${year}`;
}

/** A versão oficial da entrega ou, sem ela, a última. */
export const shownVersion = (stage: StageDeliverable | undefined) =>
  stage?.versions.find((v) => v.id === stage.official_version_id) ??
  stage?.versions.reduce((last, v) => (v.number > last.number ? v : last), stage.versions[0]!);
