import type { TiebreakCriterion } from '../types';

/** Ids dos critérios que desempatam, na ordem da API. */
export const tiebreakIds = (criteria: TiebreakCriterion[]) =>
  criteria
    .filter((item) => item.tiebreak_order != null)
    .sort((a, b) => a.tiebreak_order! - b.tiebreak_order!)
    .map((item) => item.id);

/** Troca o item de lugar com o vizinho; fora dos limites, devolve a lista como está. */
export function moveItem<T>(list: T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}
