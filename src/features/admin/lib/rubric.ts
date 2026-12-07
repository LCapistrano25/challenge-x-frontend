/**
 * Rubrica do critério. A API guarda a rubrica em um único texto (`Criterion.rubric`); a tela
 * monta os níveis do Quadro 1 do regulamento a partir dele. O texto continua legível para quem só
 * vê a rubrica (professores e avaliadores):
 *
 *   Apresenta problema, solução e resultados com sequência clara.
 *
 *   Insatisfatório (0 a 2,5): Sem sequência compreensível.
 *   Regular (2,6 a 5,0): Ideias dispersas; conexão parcial.
 *   Bom (5,1 a 7,4): Sequência clara com pequenas lacunas.
 *   Excelente (7,5 a 10): Síntese clara do problema, solução e impacto.
 *
 * Linhas fora desse padrão formam a descrição do critério.
 */

export type RubricLevelKey = 'INSUFFICIENT' | 'DEVELOPING' | 'ADEQUATE' | 'EXCELLENT';

/** Nomes e faixas do Quadro 1: são do regulamento e não se editam. */
export const RUBRIC_LEVELS: readonly { key: RubricLevelKey; label: string; range: string }[] = [
  { key: 'INSUFFICIENT', label: 'Insatisfatório', range: '0 a 2,5' },
  { key: 'DEVELOPING', label: 'Regular', range: '2,6 a 5,0' },
  { key: 'ADEQUATE', label: 'Bom', range: '5,1 a 7,4' },
  { key: 'EXCELLENT', label: 'Excelente', range: '7,5 a 10' },
];

export const levelTitle = ({ label, range }: { label: string; range: string }) =>
  `${label} (${range})`;

export const RUBRIC_LEVEL_LABEL = Object.fromEntries(
  RUBRIC_LEVELS.map((level) => [level.key, level.label]),
) as Record<RubricLevelKey, string>;

export interface RubricLevel {
  descriptor: string;
}

export interface Rubric {
  description: string;
  levels: Partial<Record<RubricLevelKey, RubricLevel>>;
}

const LEVEL_BY_LABEL = new Map<string, RubricLevelKey>([
  ...RUBRIC_LEVELS.map((level) => [level.label.toLowerCase(), level.key] as const),
  // Nomes usados antes do Quadro 1: rubricas já escritas continuam legíveis.
  ['insuficiente', 'INSUFFICIENT'],
  ['em desenvolvimento', 'DEVELOPING'],
  ['adequado', 'ADEQUATE'],
]);
// Entre parênteses vai a faixa ("0 a 2,5") ou, no formato antigo, os pontos ("0,6").
const LEVEL_LINE =
  /^\s*([^()]+?)\s*\(\s*\d+(?:[.,]\d+)?(?:\s*a\s*\d+(?:[.,]\d+)?)?\s*\)\s*:\s*(.+?)\s*$/;

export function parseRubric(text: string | null | undefined): Rubric {
  const levels: Rubric['levels'] = {};
  const description: string[] = [];
  for (const line of (text ?? '').split(/\r?\n/)) {
    const match = LEVEL_LINE.exec(line);
    const key = match ? LEVEL_BY_LABEL.get(match[1]!.toLowerCase()) : undefined;
    // Nível repetido fica na descrição: nenhum texto se perde ao salvar.
    if (match && key && !levels[key]) levels[key] = { descriptor: match[2]! };
    else description.push(line);
  }
  return { description: description.join('\n').trim(), levels };
}

export function serializeRubric(rubric: Rubric): string | null {
  const lines = RUBRIC_LEVELS.flatMap((level) => {
    // Cada nível é uma linha: quebra no descritor cairia na descrição na próxima leitura.
    const descriptor = rubric.levels[level.key]?.descriptor.trim().replace(/\s*\n\s*/g, ' ');
    return descriptor ? [`${levelTitle(level)}: ${descriptor}`] : [];
  });
  const description = rubric.description.trim();
  const text = [description, lines.join('\n')].filter(Boolean).join('\n\n');
  return text || null;
}

/** Níveis com descritor (para "2 de 4 níveis"). */
export const filledLevels = (rubric: Rubric) =>
  RUBRIC_LEVELS.filter(({ key }) => rubric.levels[key]?.descriptor.trim()).length;

/** Revisada: os quatro níveis têm descritor. */
export const isRubricComplete = (rubric: Rubric) => filledLevels(rubric) === RUBRIC_LEVELS.length;

export const rubricStatusLabel = (rubric: Rubric) =>
  isRubricComplete(rubric) ? 'Revisada' : 'A revisar';

/** "A", "A e B", "A, B e C". */
export function joinList(items: readonly string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} e ${items.at(-1)}`;
}
