import type { StageSchedule } from '@/shared/types/api';
import { isLastDay, nextStage, stageProgress, toTimelineSteps } from './stage-timeline';

const stage = (over: Partial<StageSchedule>): StageSchedule => ({
  id: 1,
  order: 1,
  name: 'Etapa',
  description: '',
  kind: 'SUBMISSION',
  starts_at: '2026-04-01T12:00:00Z',
  ends_at: '2026-04-11T12:00:00Z',
  scored: true,
  evaluation_ends_at: null,
  max_score: '3.00',
  phase_status: 'UPCOMING',
  videos: [],
  ...over,
});

describe('toTimelineSteps', () => {
  it('ordena por posição e traduz phase_status para o Stepper', () => {
    const steps = toTimelineSteps([
      stage({ id: 2, order: 2, phase_status: 'OPEN', name: 'Avaliação' }),
      stage({ id: 1, order: 1, phase_status: 'FINISHED', name: 'Formação' }),
    ]);

    expect(steps.map((s) => [s.label, s.status])).toEqual([
      ['Formação', 'done'],
      ['Avaliação', 'current'],
    ]);
    expect(steps[0]?.date).toBe('01/04/2026');
  });

  it('calcula o progresso só da etapa em andamento', () => {
    const now = new Date('2026-04-06T12:00:00Z');
    const [done, open] = toTimelineSteps(
      [stage({ phase_status: 'FINISHED' }), stage({ id: 2, order: 2, phase_status: 'OPEN' })],
      now,
    );
    expect(done?.progress).toBeUndefined();
    expect(open?.progress).toBe(50);
  });
});

describe('stageProgress', () => {
  it('limita entre 0 e 100', () => {
    const s = stage({});
    expect(stageProgress(s, new Date('2026-03-01T00:00:00Z'))).toBe(0);
    expect(stageProgress(s, new Date('2026-05-01T00:00:00Z'))).toBe(100);
  });
});

describe('isLastDay', () => {
  // 02:59 UTC de 20/03 é 23:59 de 19/03 em Brasília.
  const endsAt = '2027-03-20T02:59:00Z';

  it('vale no dia do prazo em Brasília, mesmo com a data já virada em UTC', () => {
    expect(isLastDay(endsAt, new Date('2027-03-19T12:00:00Z'))).toBe(true);
  });

  it('não vale na véspera', () => {
    expect(isLastDay(endsAt, new Date('2027-03-19T02:00:00Z'))).toBe(false);
  });

  it('não vale depois do instante do prazo, mesmo no próprio dia', () => {
    expect(isLastDay('2027-03-19T15:00:00Z', new Date('2027-03-19T16:00:00Z'))).toBe(false);
  });
  it('vira o dia à meia-noite de Brasília, não à de UTC', () => {
    expect(isLastDay(endsAt, new Date('2027-03-19T02:59:59Z'))).toBe(false);
    expect(isLastDay(endsAt, new Date('2027-03-19T03:00:00Z'))).toBe(true);
    // 22h do dia 19 em Brasília, já dia 20 em UTC.
    expect(isLastDay(endsAt, new Date('2027-03-20T01:00:00Z'))).toBe(true);
  });

  it('não vale no instante exato do prazo', () => {
    expect(isLastDay(endsAt, new Date(endsAt))).toBe(false);
  });
});

describe('nextStage', () => {
  const at = (id: number, phase_status: StageSchedule['phase_status']) =>
    stage({ id, order: id, phase_status });

  it('é a primeira não iniciada depois da aberta, pela ordem', () => {
    const stages = [at(4, 'UPCOMING'), at(1, 'UPCOMING'), at(3, 'UPCOMING'), at(2, 'OPEN')];
    expect(nextStage(stages)?.id).toBe(3);
  });

  it('sem etapa aberta, é a primeira não iniciada', () => {
    expect(nextStage([at(3, 'UPCOMING'), at(1, 'FINISHED'), at(2, 'UPCOMING')])?.id).toBe(2);
  });

  it('sem próxima, devolve null', () => {
    expect(nextStage([at(1, 'FINISHED'), at(2, 'OPEN')])).toBeNull();
  });
});
