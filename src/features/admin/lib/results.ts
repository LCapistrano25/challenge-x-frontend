import type { ResultExclusionReason, ResultRow } from '../types';

export const EXCLUSION_LABEL: Record<ResultExclusionReason, string> = {
  DISQUALIFIED: 'Equipe ou projeto desclassificado',
  NO_CHALLENGE: 'Projeto sem desafio',
  PENDING_SCORE: 'Nota de etapa pendente',
};

/** Linhas por curso (em ordem alfabética), cada grupo pela posição. */
export function groupByCourse(rows: readonly ResultRow[]) {
  const groups = new Map<number, { course: ResultRow['course']; rows: ResultRow[] }>();
  for (const row of rows) {
    const group = groups.get(row.course.id) ?? { course: row.course, rows: [] };
    group.rows.push(row);
    groups.set(row.course.id, group);
  }
  return [...groups.values()]
    .sort((a, b) => a.course.name.localeCompare(b.course.name, 'pt-BR'))
    .map((g) => ({ ...g, rows: g.rows.sort((a, b) => a.course_rank - b.course_rank) }));
}

/** Premiados (award 1 a 3) por categoria na edição inteira (D-01). */
export function podiumByCategory(rows: readonly ResultRow[]) {
  const groups = new Map<
    number,
    { category: NonNullable<ResultRow['category']>; rows: ResultRow[] }
  >();
  for (const row of rows) {
    if (!row.award || !row.category) continue;
    const group = groups.get(row.category.id) ?? { category: row.category, rows: [] };
    group.rows.push(row);
    groups.set(row.category.id, group);
  }
  return [...groups.values()]
    .sort((a, b) => a.category.name.localeCompare(b.category.name, 'pt-BR'))
    .map((g) => ({ ...g, rows: g.rows.sort((a, b) => a.award! - b.award!) }));
}
