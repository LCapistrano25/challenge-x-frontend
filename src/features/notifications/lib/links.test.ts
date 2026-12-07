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

describe('notificationPath — links perigosos ou de outro perfil', () => {
  const roles = ['STUDENT', 'TEACHER', 'EXTERNAL_EVALUATOR', 'ADMIN'] as const;
  const perigosos = [
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    '//evil.example/equipes/4',
    'https://evil.example/equipes/4',
    '/equipes/4/../../admin',
    '/equipes/4?next=https://evil.example',
    '/equipes/4#x',
    '/equipes/4\n',
    ' /equipes/4',
    '/equipes/abc',
    '/projects/1/scores/extra',
  ];

  it.each(roles.flatMap((role) => perigosos.map((link) => [role, link] as const)))(
    '%s: %j nunca vira destino fora das rotas do perfil',
    (role, link) => {
      const path = notificationPath(link, role);
      if (path === null) return;
      // Só o aluno repassa "/academico..." como está; nenhum destino pode sair do site.
      expect(path).toMatch(/^\/(academico|professor|avaliador|admin)(\/|$)/);
      expect(path).not.toMatch(/\.\.|^\/\//);
    },
  );

  it.each([
    ['STUDENT', '/admin/equipes/4'],
    ['STUDENT', '/evaluator/finalists'],
    ['TEACHER', '/projects/26/scores'],
    ['TEACHER', '/support/tickets/3'],
    ['EXTERNAL_EVALUATOR', '/equipes/4'],
    ['EXTERNAL_EVALUATOR', '/projects/26/scores'],
    ['ADMIN', '/projects/26/scores'],
    ['ADMIN', '/convites/9'],
    ['ADMIN', '/teacher/projects'],
  ] as const)('%s: link de outro perfil %s não vira link', (role, link) =>
    expect(notificationPath(link, role)).toBeNull(),
  );
});

describe('notificationPath: prefixo /academico', () => {
  it.each(['/academicoxyz', '/academico/../admin', '/academico/%2e%2e/admin'])(
    'não aceita %s',
    (link) => expect(notificationPath(link, 'STUDENT')).toBeNull(),
  );

  it.each(['/academico', '/academico/projeto', '/academico/projeto/entrega?etapa=2'])(
    'aceita %s',
    (link) => expect(notificationPath(link, 'STUDENT')).toBe(link),
  );
});
