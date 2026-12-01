import { describe, expect, it } from 'vitest';
import type { Stage } from '../types';
import { computeReadiness, type ReadinessInput } from './readiness';

const stage = (id: number, order: number, max: string | null, minEvaluations = 1) =>
  ({
    id,
    order,
    name: `Etapa ${order}`,
    scored: max !== null,
    max_score: max,
    min_evaluations: minEvaluations,
  }) as Stage;

const challenge = (id: number, courseId: number, sdgId: number, active = true) =>
  ({
    id,
    active,
    course: { id: courseId, name: `Curso ${courseId}` },
    sdg: { id: sdgId },
  }) as never;

/** Edição completa: tudo pronto para publicar. */
const ready = (): ReadinessInput => ({
  edition: { name: 'Desafio X 2027/1', min_members: 3, max_members: 5, status: 'SETUP' },
  courseIds: [1, 2],
  enabledSdgIds: [10],
  categories: 2,
  challenges: [challenge(1, 1, 10)],
  stages: [stage(1, 1, null), stage(2, 2, '10.00')],
  criteria: 3,
  stageCriteria: new Map([[2, 3]]),
  rubricsToReview: 0,
  teachers: [{ courseIds: [1] }],
  evaluators: 0,
  finalForm: 'none',
});

const item = (input: ReadinessInput, key: string) =>
  computeReadiness(input)
    .groups.flatMap((group) => group.items)
    .find((entry) => entry.key === key)!;

describe('computeReadiness', () => {
  it('edição completa: 9 de 9 obrigatórios e pronta para publicar', () => {
    const result = computeReadiness(ready());
    expect(result).toMatchObject({ done: 9, total: 9, ready: true, blockers: [] });
  });

  it('sem desafio: aponta desafios e deixa professores aguardando', () => {
    const result = computeReadiness({ ...ready(), challenges: [] });
    expect(result.blockers.map((b) => b.title)).toEqual(['Desafios', 'Professores por curso']);
    expect(item({ ...ready(), challenges: [] }, 'teachers')).toMatchObject({
      state: 'blocked',
      dependsOn: 'Desafios',
    });
  });

  it('desafio de ODS não habilitada ou curso inativo não conta', () => {
    expect(item({ ...ready(), challenges: [challenge(1, 1, 99)] }, 'challenges').state).toBe(
      'todo',
    );
    expect(item({ ...ready(), challenges: [challenge(1, 9, 10)] }, 'challenges').state).toBe(
      'todo',
    );
    expect(item({ ...ready(), challenges: [challenge(1, 1, 10, false)] }, 'challenges').state).toBe(
      'todo',
    );
  });

  it('etapas pontuadas precisam somar 10,0', () => {
    const input = { ...ready(), stages: [stage(1, 1, '2.00')] };
    expect(item(input, 'stages')).toMatchObject({ state: 'attn' });
    expect(item(input, 'stages').detail).toContain('faltam 8,0');
  });

  it('professores: o curso do desafio precisa do mínimo de avaliações da etapa', () => {
    const input = { ...ready(), stages: [stage(1, 1, '10.00', 2)], teachers: [{ courseIds: [1] }] };
    expect(item(input, 'teachers')).toMatchObject({ state: 'todo' });
    expect(item(input, 'teachers').detail).toContain('Curso 1');
    const enough = { ...input, teachers: [{ courseIds: [1] }, { courseIds: [1] }] };
    expect(item(enough, 'teachers').state).toBe('done');
  });

  it('cada etapa pontuada precisa de ao menos um critério', () => {
    const input = { ...ready(), stageCriteria: new Map<number, number>() };
    expect(item(input, 'stageCriteria')).toMatchObject({ state: 'todo' });
    expect(item({ ...ready(), stages: [] }, 'stageCriteria')).toMatchObject({
      state: 'blocked',
      dependsOn: 'Etapas e prazos',
    });
  });

  it('rubricas a revisar são recomendadas e não bloqueiam', () => {
    const result = computeReadiness({ ...ready(), rubricsToReview: 2 });
    expect(item({ ...ready(), rubricsToReview: 2 }, 'rubrics')).toMatchObject({
      state: 'todo',
      required: false,
    });
    expect(result.ready).toBe(true);
  });

  it('fase final fica travada até publicar', () => {
    expect(item(ready(), 'evaluators').state).toBe('locked');
    const published = { ...ready(), edition: { ...ready().edition, status: 'PUBLISHED' as const } };
    expect(item(published, 'evaluators').state).toBe('todo');
    expect(item({ ...published, evaluators: 2 }, 'evaluators').state).toBe('done');
    expect(item({ ...published, finalForm: 'published' }, 'finalForm').state).toBe('done');
  });
});
