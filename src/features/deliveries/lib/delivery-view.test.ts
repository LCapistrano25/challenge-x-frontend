import {
  byPriority,
  coursesOf,
  deliveryPath,
  deliveryStatus,
  filterDeliveries,
  summarize,
} from './delivery-view';
import type { TeacherProjectRow } from '../types';

const ES = { id: 1, name: 'Engenharia de Software' };
const SI = { id: 2, name: 'Sistemas de Informação' };

const make = (
  id: number,
  deliverable: TeacherProjectRow['deliverable_status'],
  mine: TeacherProjectRow['my_evaluation_status'] = 'NOT_STARTED',
  over: Partial<TeacherProjectRow> = {},
): TeacherProjectRow => ({
  project: { id, title: `Projeto ${id}` },
  team: { id: id + 100, name: `Equipe ${id}`, code: `DX${id}` },
  team_status: 'ACTIVE',
  challenge_course: ES,
  stage: { id: 7, name: 'Entrega Preliminar', order: 3 },
  deliverable_status: deliverable,
  evaluation_count: 0,
  min_evaluations: 2,
  my_evaluation_status: mine,
  ...over,
});

describe('deliveryStatus', () => {
  it('deriva a situação da entrega e da minha avaliação', () => {
    expect(deliveryStatus(make(1, 'SUBMITTED'))).toBe('PENDING_EVALUATION');
    expect(deliveryStatus(make(1, 'SUBMITTED', 'DRAFT'))).toBe('PENDING_EVALUATION');
    expect(deliveryStatus(make(1, 'SUBMITTED', 'FINALIZED'))).toBe('EVALUATED');
    expect(deliveryStatus(make(1, 'NOT_SUBMITTED'))).toBe('NOT_SUBMITTED');
    expect(deliveryStatus(make(1, 'NOT_DELIVERED'))).toBe('NOT_DELIVERED');
  });
});

describe('summarize e byPriority', () => {
  const items = [
    make(1, 'SUBMITTED', 'FINALIZED'),
    make(2, 'NOT_SUBMITTED'),
    make(3, 'SUBMITTED'),
    make(4, 'SUBMITTED', 'DRAFT'),
  ];

  it('conta por situação e calcula o progresso', () => {
    expect(summarize(items)).toMatchObject({ total: 4, pending: 2, evaluated: 1, progress: 25 });
  });

  it('ordena pendentes primeiro, mantendo a ordem do back-end', () => {
    expect(byPriority(items).map((r) => r.project.id)).toEqual([3, 4, 2, 1]);
    expect(summarize(byPriority(items)).next?.project.id).toBe(3);
  });

  it('conta projetos, não etapas, e ignora o que equipe inativa não pode entregar', () => {
    const inactive = { team_status: 'DISQUALIFIED' as const };
    const rows = [
      make(1, 'SUBMITTED', 'FINALIZED'),
      make(1, 'NOT_SUBMITTED', 'NOT_STARTED', { stage: { id: 8, name: 'Final', order: 4 } }),
      make(2, 'NOT_SUBMITTED', 'NOT_STARTED', inactive),
    ];

    expect(summarize(rows)).toMatchObject({ projects: 2, evaluable: 2, progress: 50 });
  });

  it('lista vazia não quebra', () => {
    expect(summarize([])).toMatchObject({ total: 0, progress: 0, next: null });
  });
});

describe('filterDeliveries e coursesOf', () => {
  const items = [
    make(1, 'SUBMITTED', 'NOT_STARTED', {
      project: { id: 1, title: 'Portal de Extensão' },
      team: { id: 9, name: 'Equipe Aurora', code: 'A' },
    }),
    make(2, 'SUBMITTED', 'FINALIZED', { challenge_course: SI }),
  ];
  const none = { course: '', status: '', query: '' };

  it('filtra por curso, status e texto (projeto ou equipe, sem diferenciar maiúsculas)', () => {
    expect(filterDeliveries(items, none)).toHaveLength(2);
    expect(filterDeliveries(items, { ...none, course: '2' })).toHaveLength(1);
    expect(filterDeliveries(items, { ...none, status: 'EVALUATED' })).toHaveLength(1);
    expect(filterDeliveries(items, { ...none, query: 'AURORA' })[0]?.project.id).toBe(1);
    expect(
      filterDeliveries(items, { course: '2', status: 'PENDING_EVALUATION', query: '' }),
    ).toEqual([]);
  });

  it('lista os cursos sem repetir', () => {
    expect(coursesOf([...items, make(3, 'SUBMITTED')])).toEqual([ES, SI]);
  });
});

describe('deliveryPath', () => {
  it('aponta para a avaliação da etapa do projeto', () => {
    expect(deliveryPath(make(40, 'SUBMITTED'))).toBe('/professor/projetos/40/etapas/7');
  });
});
