import {
  formatDateOnly,
  formatFileSize,
  formatScore,
  formatSentAt,
  formatTotal,
  initialValues,
  maxTotal,
  parseScore,
  stageGrade,
  toEvaluationWrite,
  totalScore,
  validateScores,
} from './evaluation';
import type { EvaluationCriterion } from '../types';

const criterion = (id: number, max: string): EvaluationCriterion => ({
  stage_criterion_id: id,
  criterion: { id: id + 10, name: `C${id}`, rubric: null },
  max_score: max,
});
const criteria = [criterion(1, '2.00'), criterion(2, '3.00')];

describe('parseScore', () => {
  it.each([
    ['1,5', 1.5],
    ['1.5', 1.5],
    [' 2 ', 2],
    ['0', 0],
    ['2,25', 2.25],
  ])('%s → %s', (raw, expected) => expect(parseScore(raw)).toBe(expected));

  it.each(['', 'abc', '1,555', '-1', '1,5,2'])('rejeita "%s"', (raw) =>
    expect(parseScore(raw)).toBeNull(),
  );
});

describe('formatação', () => {
  it('notas em pt-BR', () => {
    expect(formatScore(2)).toBe('2,0');
    expect(formatScore(1.5)).toBe('1,5');
    expect(formatScore(8.25)).toBe('8,25');
    expect(formatTotal(8, 10)).toBe('8,0 / 10,0');
  });

  it('tamanho de arquivo', () => {
    expect(formatFileSize(1887436)).toBe('1,8 MB');
    expect(formatFileSize(126976)).toBe('124 KB');
    expect(formatFileSize(10)).toBe('1 KB');
  });

  it('datas', () => {
    expect(formatSentAt('2026-10-06T14:32:00')).toBe('06/10/2026 às 14h32');
    expect(formatDateOnly('2026-10-07')).toBe('07/10/2026');
  });
});

describe('stageGrade (D-02)', () => {
  const weights = [criterion(1, '10.00'), criterion(2, '10.00')];

  it('(soma dos pontos / soma dos máximos) × valor da etapa', () => {
    expect(stageGrade(15, weights, 3)).toBe(2.25);
    expect(stageGrade(20, weights, 3)).toBe(3);
    expect(stageGrade(1, [criterion(1, '3.00')], 2)).toBe(0.67);
  });

  it('arredonda meio para cima, como o back-end', () => {
    const four = [1, 2, 3, 4].map((id) => criterion(id, '10.00'));
    expect(stageGrade(29, four, 3)).toBe(2.18);
  });

  it('sem critérios não divide por zero', () => {
    expect(stageGrade(0, [], 3)).toBe(0);
  });
});

describe('validateScores', () => {
  it('exige todas as notas', () => {
    expect(validateScores(criteria, { 1: '1', 2: '' })).toEqual({ 2: 'Informe a nota.' });
  });

  it('rejeita formato inválido e nota acima do máximo', () => {
    expect(validateScores(criteria, { 1: 'x', 2: '3,5' })).toEqual({
      1: 'Use um número, ex.: 1,5.',
      2: 'A nota máxima é 3,0.',
    });
  });

  it('aceita de 0 até o máximo, inclusive', () => {
    expect(validateScores(criteria, { 1: '0', 2: '3' })).toEqual({});
  });
});

describe('totais', () => {
  it('soma as notas válidas e ignora o resto', () => {
    expect(totalScore(criteria, { 1: '1,5', 2: '2,5' })).toBe(4);
    expect(totalScore(criteria, { 1: 'x', 2: '2,5' })).toBe(2.5);
    expect(totalScore(criteria, { 1: '9', 2: '' })).toBe(0);
  });

  it('o máximo é a soma dos máximos', () => {
    expect(maxTotal(criteria)).toBe(5);
  });
});

describe('contrato do PUT', () => {
  it('preenche com as notas salvas e monta o corpo FINALIZED com pontos decimais', () => {
    const values = initialValues({
      project: { id: 40, title: 'P' },
      stage: { id: 7, name: 'E', max_score: '5.00' },
      criteria,
      evaluation: {
        id: 1,
        project_id: 40,
        stage_id: 7,
        status: 'DRAFT',
        comment: null,
        items: [{ stage_criterion_id: 1, points: '1.50', comment: null }],
        total: '1.50',
        created_at: '2026-10-22T16:00:00Z',
        finalized_at: null,
      },
    });
    expect(values).toEqual({ 1: '1,5', 2: '' });
    expect(toEvaluationWrite(criteria, { 1: '1,5', 2: '3' }, '  ')).toEqual({
      status: 'FINALIZED',
      items: [
        { stage_criterion_id: 1, points: '1.5' },
        { stage_criterion_id: 2, points: '3' },
      ],
    });
  });
});
