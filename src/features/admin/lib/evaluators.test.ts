import { describe, expect, it } from 'vitest';
import { filterEvaluators, validateEvaluatorForm } from './evaluators';

const link = {
  id: 1,
  edition_id: 7,
  evaluator: { user_id: 1, name: 'Ana Ribeiro', email: 'ana@x.org', institution: 'Saúde' },
  course: null,
  created_at: '',
  updated_at: '',
};

describe('avaliadores externos', () => {
  it('busca por nome, organização ou e-mail, sem acento', () => {
    expect(filterEvaluators([link], 'saude')).toHaveLength(1);
    expect(filterEvaluators([link], 'ana@x')).toHaveLength(1);
    expect(filterEvaluators([link], 'bruno')).toHaveLength(0);
  });

  it('exige nome, e-mail válido, senha e edição', () => {
    const errors = validateEvaluatorForm({
      name: ' ',
      email: 'ana',
      password: '',
      institution: '',
      editionId: '',
      courseId: '',
    });
    expect(Object.keys(errors).sort()).toEqual(['editionId', 'email', 'name', 'password']);
  });
});
