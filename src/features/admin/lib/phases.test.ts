import type { Stage } from '../types';
import { endOfDayIso, startOfDayIso } from './dates';
import { buildPhases, daysBetween, heroFromPhases, listNames } from './phases';

function stage(id: number, name: string, start: string, end: string): Stage {
  return {
    id,
    edition_id: 7,
    order: id,
    name,
    description: '',
    kind: 'SUBMISSION',
    starts_at: start && startOfDayIso(start),
    ends_at: end && endOfDayIso(end),
    evaluation_ends_at: null,
    scored: false,
    max_score: null,
    min_evaluations: 1,
    submission_fields: [],
    videos: [],
    created_at: '',
    updated_at: '',
  };
}

const STAGES = [
  stage(1, 'Inscrição', '2027-03-01', '2027-03-05'),
  stage(2, 'Ideação', '2027-03-08', '2027-03-12'),
  stage(3, 'Protótipo', '2027-03-15', '2027-03-20'),
  stage(4, 'Final', '2027-03-25', '2027-03-30'),
];

const hero = (stages: Stage[], today: string) => heroFromPhases(buildPhases(stages, today), today);

describe('buildPhases', () => {
  it('concluída, em andamento, a 1ª futura "A seguir" e as demais "Depois"', () => {
    const phases = buildPhases(STAGES, '2027-03-10');
    expect(phases.map((phase) => phase.state)).toEqual(['done', 'current', 'next', 'later']);
    expect(phases[1]).toMatchObject({ startDay: '2027-03-08', endDay: '2027-03-12' });
  });

  it('etapa que começa hoje já está em andamento', () => {
    expect(buildPhases(STAGES, '2027-03-08')[1]?.state).toBe('current');
  });

  it('datas vazias não quebram: a etapa fica para depois, sem dias', () => {
    const phases = buildPhases([stage(1, 'Sem data', '', '')], '2027-03-10');
    expect(phases[0]).toMatchObject({ startDay: '', endDay: '', state: 'next' });
  });
});

describe('heroFromPhases', () => {
  it('com etapa em andamento, conta os dias até o fim dela', () => {
    expect(hero(STAGES, '2027-03-10')).toEqual({
      headline: 'Faltam 2 dias',
      lead: 'Ideação termina em 12/03/2027.',
    });
    expect(hero(STAGES, '2027-03-11').headline).toBe('Falta 1 dia');
    expect(hero(STAGES, '2027-03-12').headline).toBe('Último dia');
  });

  it('duas etapas terminando no mesmo dia aparecem juntas', () => {
    const stages = [...STAGES, stage(5, 'Mentoria', '2027-03-09', '2027-03-12')];
    expect(hero(stages, '2027-03-10').lead).toBe('Ideação e Mentoria terminam em 12/03/2027.');
  });

  it('sem etapa em andamento, conta os dias até a próxima', () => {
    expect(hero(STAGES, '2027-03-06')).toEqual({
      headline: 'Faltam 2 dias',
      lead: 'Ideação começa em 08/03/2027.',
    });
    expect(hero(STAGES, '2027-03-07').headline).toBe('Falta 1 dia');
  });

  it('com todas concluídas, é o momento final', () => {
    expect(hero(STAGES, '2027-04-01')).toEqual({
      headline: 'Momento final',
      lead: 'Todas as etapas do cronograma foram concluídas.',
    });
  });
});

describe('daysBetween e listNames', () => {
  it('conta dias inteiros e devolve 0 sem data', () => {
    expect(daysBetween('2027-02-27', '2027-03-01')).toBe(2);
    expect(daysBetween('', '2027-03-01')).toBe(0);
  });

  it('junta nomes com vírgula e "e"', () => {
    expect(listNames([])).toBe('');
    expect(listNames(['A'])).toBe('A');
    expect(listNames(['A', 'B', 'C'])).toBe('A, B e C');
  });
});
