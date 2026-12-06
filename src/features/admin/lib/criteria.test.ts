import type { Criterion, Stage, StageCriterion } from '../types';
import {
  buildCatalogRows,
  buildCriterionRows,
  planStageCriteria,
  searchCatalog,
  stageGrade,
  validateCriterionForm,
  validateWeight,
  weightShares,
} from './criteria';

const stage = (id: number, order: number, name: string, maxScore: string) =>
  ({ id, order, name, scored: true, max_score: maxScore }) as Stage;
const criterion = (id: number, name: string, rubric: string | null = null) =>
  ({ id, edition_id: 7, name, rubric, tiebreak_order: null }) as Criterion;
const link = (criterionId: number, name: string, maxScore: string): StageCriterion => ({
  id: criterionId * 10,
  criterion: { id: criterionId, name },
  max_score: maxScore,
});

const entrega = stage(3, 3, 'Entrega', '3.00');
const apresentacao = stage(4, 4, 'Apresentação', '2.00');
const stages = [entrega, apresentacao];
const criteria = [
  criterion(703, 'Resultado e evidências'),
  criterion(704, 'Clareza da apresentação'),
  criterion(705, 'Domínio da proposta'),
  criterion(706, 'Respostas à banca'),
  criterion(707, 'Impacto social'),
];
const stageCriteria = new Map([
  [3, [link(703, 'Resultado e evidências', '3.00')]],
  [
    4,
    [
      link(704, 'Clareza da apresentação', '0.80'),
      link(705, 'Domínio da proposta', '0.80'),
      link(706, 'Respostas à banca', '0.40'),
    ],
  ],
]);

describe('linhas da tabela de critérios', () => {
  const rows = buildCriterionRows(criteria, stages, stageCriteria);

  it('lista os critérios pela ordem das etapas e os sem etapa no fim', () => {
    expect(rows.map((row) => [row.criterion.name, row.stage?.name ?? null, row.maxScore])).toEqual([
      ['Resultado e evidências', 'Entrega', 3],
      ['Clareza da apresentação', 'Apresentação', 0.8],
      ['Domínio da proposta', 'Apresentação', 0.8],
      ['Respostas à banca', 'Apresentação', 0.4],
      ['Impacto social', null, null],
    ]);
  });
});

describe('catálogo de critérios', () => {
  const rows = buildCatalogRows(criteria, stages, stageCriteria);

  it('uma linha por critério, com as etapas em que é usado', () => {
    expect(rows.map((row) => [row.criterion.name, row.stages.map((s) => s.name)])).toEqual([
      ['Resultado e evidências', ['Entrega']],
      ['Clareza da apresentação', ['Apresentação']],
      ['Domínio da proposta', ['Apresentação']],
      ['Respostas à banca', ['Apresentação']],
      ['Impacto social', []],
    ]);
  });

  it('busca sem acento', () => {
    expect(searchCatalog(rows, 'dominio').map((r) => r.criterion.id)).toEqual([705]);
    expect(searchCatalog(rows, ' ')).toHaveLength(5);
  });
});

describe('validateCriterionForm', () => {
  const context = { criteria, criterionId: 704 };

  it('só o nome é obrigatório', () => {
    expect(validateCriterionForm({ name: '', description: '' }, context)).toEqual({
      name: 'Informe o nome do critério.',
    });
    expect(validateCriterionForm({ name: 'Novo', description: '' }, context)).toEqual({});
  });

  it('nome único na edição, sem diferenciar maiúsculas e acentos', () => {
    expect(
      validateCriterionForm({ name: 'respostas a banca', description: '' }, context).name,
    ).toBe('Já existe critério com este nome na edição.');
    expect(
      validateCriterionForm({ name: 'Clareza da apresentação', description: '' }, context),
    ).toEqual({});
  });
});

describe('pesos na avaliação da etapa (D-02)', () => {
  it('o peso pode passar do valor da etapa, até 99,99', () => {
    expect(validateWeight('10')).toBeUndefined();
    expect(validateWeight('100')).toBe('Use até 99,99.');
    expect(validateWeight('0')).toBe('Use um número maior que zero.');
    expect(validateWeight('')).toBe('Informe o peso.');
  });

  it('cada critério vale peso ÷ soma dos pesos × valor da etapa', () => {
    expect(weightShares(['10', '10'], 8)).toEqual([4, 4]);
    expect(weightShares(['20', '10'], 6)).toEqual([4, 2]);
    // Peso inválido conta como zero.
    expect(weightShares(['10', 'x'], 8)).toEqual([8, 0]);
  });

  it('nota da etapa: soma das notas ÷ soma dos pesos × valor da etapa', () => {
    expect(stageGrade([8, 5], [10, 10], 8)).toBeCloseTo(5.2);
    expect(stageGrade([], [], 8)).toBe(0);
  });
});

describe('planStageCriteria', () => {
  const current = stageCriteria.get(4)!;

  it('critério novo recebe o peso padrão 10', () => {
    expect(planStageCriteria([703], [])).toEqual([{ criterion_id: 703, max_score: '10.00' }]);
  });

  it('mantém o peso dos já vinculados, mesmo acima do valor da etapa', () => {
    expect(planStageCriteria([704, 705, 707], current)).toEqual([
      { criterion_id: 704, max_score: '0.80' },
      { criterion_id: 705, max_score: '0.80' },
      { criterion_id: 707, max_score: '10.00' },
    ]);
  });
});
