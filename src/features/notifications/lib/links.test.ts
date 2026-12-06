import { notificationPath, studentNotificationPath } from './links';

describe('studentNotificationPath', () => {
  it.each([
    ['/projects/26/scores', '/academico/notas'],
    ['/projects/26/deliverables', '/academico/projeto'],
    ['/equipes/4', '/academico/equipe'],
    ['/convites/9', '/academico'],
    ['/support/tickets/3', '/academico/duvidas'],
    ['/academico/projeto', '/academico/projeto'],
  ])('%s → %s', (link, path) => expect(studentNotificationPath(link)).toBe(path));

  it.each([null, '', '/algo/novo', 'https://exemplo.com'])('sem destino para %s', (link) =>
    expect(studentNotificationPath(link)).toBeNull(),
  );
});

describe('notificationPath', () => {
  it.each([
    ['TEACHER', '/teacher/projects', '/professor'],
    ['TEACHER', '/equipes/4', '/professor/lideranca'],
    ['EXTERNAL_EVALUATOR', '/evaluator/finalists', '/avaliador'],
    ['ADMIN', '/equipes/4', '/admin/equipes/4'],
    ['ADMIN', '/support/tickets/8', '/admin/chamados'],
    ['ADMIN', '/admin/editions/3/evaluator-assignments', '/admin/distribuicao'],
    ['ADMIN', '/admin/editions/3', '/admin/edicoes/3'],
    ['STUDENT', '/equipes/4', '/academico/equipe'],
  ] as const)('%s: %s → %s', (role, link, path) => expect(notificationPath(link, role)).toBe(path));

  it.each([
    ['STUDENT', '/teacher/projects'],
    ['TEACHER', '/evaluator/finalists'],
    ['EXTERNAL_EVALUATOR', '/teacher/projects'],
    ['ADMIN', '/admin/editions/x'],
    ['ADMIN', '/academico/projeto'],
  ] as const)('%s: sem destino para %s', (role, link) =>
    expect(notificationPath(link, role)).toBeNull(),
  );
});
