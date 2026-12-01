import { toFinalEvaluationWrite, validateAnswers } from './final-evaluation';
import type { FinalQuestion } from '../types';

const questions: FinalQuestion[] = [
  { id: 1, order: 1, prompt: 'Pitch', kind: 'SCORE', max_score: '10.00' },
  { id: 2, order: 2, prompt: 'Comentário', kind: 'TEXT', max_score: null },
];

describe('validateAnswers', () => {
  it('no rascunho aceita perguntas vazias', () => {
    expect(validateAnswers(questions, {}, false)).toEqual({});
  });

  it('ao finalizar exige todas as respostas', () => {
    expect(Object.keys(validateAnswers(questions, {}, true))).toEqual(['1', '2']);
  });

  it('recusa nota acima do máximo ou com 3 casas', () => {
    expect(validateAnswers(questions, { 1: '10,5' }, false)[1]).toMatch(/de 0 a 10/);
    expect(validateAnswers(questions, { 1: '8.555' }, false)[1]).toBeDefined();
    expect(validateAnswers(questions, { 1: '8,5' }, false)).toEqual({});
  });
});

describe('toFinalEvaluationWrite', () => {
  it('converte vírgula, omite vazias e define o status', () => {
    expect(toFinalEvaluationWrite(questions, { 1: '8,5', 2: ' ' }, '', true)).toEqual({
      status: 'EVALUATED',
      comment: null,
      answers: [{ question_id: 1, value: '8.5', text: null }],
    });
  });
});
