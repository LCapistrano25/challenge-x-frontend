import type { Stage } from '../types';
import { endOfDayIso, startOfDayIso } from './dates';
import { emptyStageForm } from './stages';

/** A etapa nova já começa no dia seguinte ao fim da anterior (sugestão da homologação, #399). */
const last = {
  order: 2,
  starts_at: startOfDayIso('2027-03-01'),
  ends_at: endOfDayIso('2027-03-19'),
} as Stage;

describe('emptyStageForm', () => {
  it('começa no dia seguinte ao fim da última etapa', () => {
    expect(emptyStageForm(3, last).startDay).toBe('2027-03-20');
  });

  it('sem etapa anterior, começa em branco', () => {
    expect(emptyStageForm(1).startDay).toBe('');
  });
});
