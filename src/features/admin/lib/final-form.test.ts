import {
  formToDraft,
  toFinalFormWrite,
  validateFinalForm,
  type FinalFormDraft,
} from './final-form';

const draft: FinalFormDraft = {
  title: ' Banca final ',
  questions: [
    { key: 1, prompt: ' Clareza ', kind: 'SCORE', maxScore: '10' },
    { key: 2, prompt: 'Comentários', kind: 'TEXT', maxScore: '5' },
  ],
};

describe('formulário da avaliação final', () => {
  it('numera as perguntas e só manda max_score em perguntas de nota', () => {
    expect(toFinalFormWrite(draft)).toEqual({
      title: 'Banca final',
      questions: [
        { order: 1, prompt: 'Clareza', kind: 'SCORE', max_score: '10.00' },
        { order: 2, prompt: 'Comentários', kind: 'TEXT', max_score: null },
      ],
    });
    expect(toFinalFormWrite({ ...draft, title: '  ' }).title).toBeNull();
  });

  it('exige enunciado e nota máxima positiva', () => {
    expect(validateFinalForm(draft)).toEqual({});
    expect(
      validateFinalForm({
        title: '',
        questions: [
          { key: 7, prompt: ' ', kind: 'SCORE', maxScore: '0' },
          { key: 8, prompt: 'Ok', kind: 'SCORE', maxScore: '' },
        ],
      }),
    ).toEqual({
      7: { prompt: 'Informe o enunciado.', maxScore: 'Use um número maior que zero.' },
      8: { maxScore: 'Informe a nota máxima.' },
    });
  });

  it('carrega o formulário salvo na ordem das perguntas', () => {
    const loaded = formToDraft({
      id: 4,
      edition_id: 3,
      title: null,
      published: false,
      created_at: '',
      updated_at: '',
      questions: [
        { id: 2, order: 2, prompt: 'B', kind: 'TEXT', max_score: null },
        { id: 1, order: 1, prompt: 'A', kind: 'SCORE', max_score: '10.00' },
      ],
    });
    expect(loaded).toEqual({
      title: '',
      questions: [
        { key: 1, prompt: 'A', kind: 'SCORE', maxScore: '10,0' },
        { key: 2, prompt: 'B', kind: 'TEXT', maxScore: '' },
      ],
    });
  });
});
