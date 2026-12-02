import type { Criterion, Stage, StageCriterion } from '../types';
import {
  buildCriterionRows,
  filterCriterionRows,
  planCriterionLink,
  emptyCriterionForm,
  planStageCriteria,
  validateCriterionForm,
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

  it('busca sem acento e filtra por etapa', () => {
    expect(filterCriterionRows(rows, 'dominio', '').map((r) => r.criterion.id)).toEqual([705]);
    expect(filterCriterionRows(rows, '', '3').map((r) => r.criterion.id)).toEqual([703]);
    expect(filterCriterionRows(rows, '', 'none').map((r) => r.criterion.id)).toEqual([707]);
  });
});

describe('validateCriterionForm', () => {
  const context = { criteria, stages, stageCriteria, criterionId: 704 };

  it('o valor é um peso: a soma dos critérios pode passar do valor da etapa (D-02)', () => {
    const values = { name: 'Clareza da apresentação', stageId: '4', description: '' };
    expect(validateCriterionForm({ ...values, maxScore: '10' }, context)).toEqual({});
    expect(validateCriterionForm({ ...values, maxScore: '100' }, context).maxScore).toBe(
      'Use até 99,99.',
    );
  });

  it('cadastro começa com o peso padrão 10', () => {
    expect(emptyCriterionForm().maxScore).toBe('10,0');
  });

  it('critério pode nascer sem etapa: só o nome é obrigatório', () => {
    expect(
      validateCriterionForm({ name: '', stageId: '', maxScore: '', description: '' }, context),
    ).toEqual({ name: 'Informe o nome do critério.' });
    expect(
      validateCriterionForm({ name: 'Novo', stageId: '', maxScore: '', description: '' }, context),
    ).toEqual({});
  });

  it('escolhida a etapa, a pontuação passa a ser obrigatória', () => {
    expect(
      validateCriterionForm({ name: 'Novo', stageId: '4', maxScore: '', description: '' }, context),
    ).toEqual({ maxScore: 'Informe a pontuação máxima.' });
    expect(
      validateCriterionForm(
        { name: 'Novo', stageId: '4', maxScore: '1,555', description: '' },
        context,
      ).maxScore,
    ).toBe('Use um número com até 2 casas decimais, ex.: 1,5.');
  });

  it('nome único na edição; etapa inexistente é recusada', () => {
    const errors = validateCriterionForm(
      { name: 'respostas à banca', stageId: '99', maxScore: '0,4', description: '' },
      context,
    );
    expect(errors.name).toBe('Já existe critério com este nome na edição.');
    expect(errors.stageId).toBe('Selecione a etapa.');
  });
});

describe('planCriterionLink', () => {
  it('troca de etapa: libera a antiga antes de gravar a nova', () => {
    const changes = planCriterionLink(
      706,
      { stageId: 4, maxScore: 0.4 },
      { stageId: 3, maxScore: 0.5 },
      stageCriteria,
    );
    expect(changes).toEqual([
      {
        stageId: 4,
        items: [
          { criterion_id: 704, max_score: '0.80' },
          { criterion_id: 705, max_score: '0.80' },
        ],
      },
      {
        stageId: 3,
        items: [
          { criterion_id: 703, max_score: '3.00' },
          { criterion_id: 706, max_score: '0.50' },
        ],
      },
    ]);
  });

  it('na mesma etapa, o critério mantém a posição', () => {
    expect(
      planCriterionLink(
        704,
        { stageId: 4, maxScore: 0.8 },
        { stageId: 4, maxScore: 0.7 },
        stageCriteria,
      ),
    ).toEqual([
      {
        stageId: 4,
        items: [
          { criterion_id: 704, max_score: '0.70' },
          { criterion_id: 705, max_score: '0.80' },
          { criterion_id: 706, max_score: '0.40' },
        ],
      },
    ]);
  });

  it('sem etapa: só tira o critério da etapa anterior', () => {
    expect(planCriterionLink(706, { stageId: 4, maxScore: 0.4 }, null, stageCriteria)).toEqual([
      {
        stageId: 4,
        items: [
          { criterion_id: 704, max_score: '0.80' },
          { criterion_id: 705, max_score: '0.80' },
        ],
      },
    ]);
    expect(planCriterionLink(710, { stageId: null, maxScore: null }, null, stageCriteria)).toEqual(
      [],
    );
  });

  it('sem mudança de etapa nem pontos, não grava nada', () => {
    expect(
      planCriterionLink(
        706,
        { stageId: 4, maxScore: 0.4 },
        { stageId: 4, maxScore: 0.4 },
        stageCriteria,
      ),
    ).toEqual([]);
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
