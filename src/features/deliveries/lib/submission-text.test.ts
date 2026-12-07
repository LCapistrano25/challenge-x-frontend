import type { DeliverableField } from '@/features/projects';
import { toSubmissionFormData, validateDelivery } from './submission';

/** Campo de entrega em texto (LCapistrano25/challenge-x-api#399, item 5). */
const textField: DeliverableField = {
  id: 7,
  kind: 'TEXT',
  label: 'Resumo da ideia',
  required: true,
  formats: null,
  max_size_mb: null,
};

describe('submission — campo de texto', () => {
  it('exige o texto quando obrigatório e limita a 5.000 caracteres', () => {
    const base = { files: {}, links: {}, notes: '' };
    expect(validateDelivery([textField], { ...base, texts: { 7: '   ' } })[7]).toBeTruthy();
    expect(validateDelivery([textField], { ...base, texts: { 7: 'x'.repeat(5001) } })[7]).toMatch(
      /5\.000/,
    );
    expect(validateDelivery([textField], { ...base, texts: { 7: 'Nossa ideia.' } })).toEqual({});
  });

  it('manda o texto sem espaços nas pontas no item do campo', () => {
    const body = toSubmissionFormData([textField], {
      files: {},
      links: {},
      texts: { 7: '  Nossa ideia.  ' },
      notes: '',
    });
    expect(JSON.parse(String(body.get('items')))).toEqual([{ field_id: 7, text: 'Nossa ideia.' }]);
  });
});
