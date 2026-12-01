import { studentNotificationPath } from './links';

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
