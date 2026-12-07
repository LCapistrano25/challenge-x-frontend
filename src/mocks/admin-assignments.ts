/**
 * Mocks dos avaliadores sorteados por projeto (ADMIN), no formato de docs/api/openapi.yaml.
 * Estado em memória, reiniciado nos testes. Os professores seguem o mock de admin-teachers.
 */
import { http, HttpResponse } from 'msw';
import type { EvaluatorAssignments, ProjectEvaluators } from '@/features/admin';

const NEEDED = 2;
const COURSE_1 = { id: 1, name: 'Engenharia de Software' };
const COURSE_3 = { id: 3, name: 'Sistemas de Informação' };

/** Professores do mock de admin-teachers: 1 Carla, 2 Helena, 3 Marcos (inativo), 4 Rafael. */
const NAMES: Record<number, string> = {
  1: 'Carla Mendes',
  2: 'Helena Costa',
  3: 'Marcos Lima',
  4: 'Rafael Nunes',
};
const ACTIVE_BY_COURSE: Record<number, number[]> = { 1: [1, 4], 3: [] };

const teamRef = (id: number, name: string, code: string) => ({ id, name, code });
const evaluator = (user_id: number, available = true) => ({
  user_id,
  name: NAMES[user_id]!,
  available,
});
const row = (
  project_id: number,
  title: string,
  team: ProjectEvaluators['team'],
  course: ProjectEvaluators['course'],
  evaluators: ProjectEvaluators['evaluators'],
): ProjectEvaluators => ({ project_id, title, team, course, evaluators, missing: 0 });

function build(): ProjectEvaluators[] {
  return [
    row(
      40,
      'Monitoramento inteligente do consumo de água',
      teamRef(12, 'Equipe Aurora', 'DXA7K2'),
      COURSE_1,
      [evaluator(1), evaluator(4)],
    ),
    row(41, 'Portal de Extensão', teamRef(13, 'Equipe Boreal', 'DXB9M4'), COURSE_1, [evaluator(1)]),
    row(42, '', teamRef(14, 'Equipe Cerrado', 'DXC3P8'), COURSE_3, [evaluator(3, false)]),
  ].map(withMissing);
}

const withMissing = (project: ProjectEvaluators): ProjectEvaluators => ({
  ...project,
  missing: Math.max(0, NEEDED - project.evaluators.filter((e) => e.available).length),
});

let projects = build();

export function resetAdminAssignmentsMock() {
  projects = build();
}

const error = (status: number, code: string, message: string) =>
  HttpResponse.json({ error: { code, message, details: null } }, { status });

function snapshot(): EvaluatorAssignments {
  const count = new Map<number, number>();
  projects.forEach((p) =>
    p.evaluators.forEach((e) => count.set(e.user_id, (count.get(e.user_id) ?? 0) + 1)),
  );
  return {
    needed: NEEDED,
    projects,
    teachers: Object.entries(NAMES).map(([id, name]) => ({
      user_id: Number(id),
      name,
      project_count: count.get(Number(id)) ?? 0,
    })),
  };
}

const find = (id: unknown) => projects.find((p) => p.project_id === Number(id));
const save = (project: ProjectEvaluators) => {
  const next = withMissing(project);
  projects = projects.map((p) => (p.project_id === next.project_id ? next : p));
  return next;
};

export function adminAssignmentHandlers(deny: () => Response | null) {
  return [
    http.get('*/api/admin/editions/:editionId/evaluator-assignments', () => {
      return deny() ?? HttpResponse.json(snapshot());
    }),
    http.post(
      '*/api/admin/projects/:projectId/evaluators/:userId/replace',
      async ({ params, request }) => {
        const denied = deny();
        if (denied) return denied;
        const project = find(params.projectId);
        const old = project?.evaluators.find((e) => e.user_id === Number(params.userId));
        if (!project || !old) return error(404, 'not_found', 'Avaliador não atribuído ao projeto.');
        const { teacher_id } = (await request.json()) as { teacher_id: number };
        const allowed = (ACTIVE_BY_COURSE[project.course.id] ?? []).includes(teacher_id);
        if (!allowed || project.evaluators.some((e) => e.user_id === teacher_id)) {
          return error(400, 'validation_error', 'Professor indisponível para este projeto.');
        }
        return HttpResponse.json(
          save({
            ...project,
            evaluators: project.evaluators.map((e) => (e === old ? evaluator(teacher_id) : e)),
          }),
        );
      },
    ),
    http.post('*/api/admin/projects/:projectId/evaluators/draw', ({ params }) => {
      const denied = deny();
      if (denied) return denied;
      const project = find(params.projectId);
      if (!project) return error(404, 'not_found', 'Projeto não encontrado.');
      // Encerra os indisponíveis e completa as vagas com quem do curso ainda não está no projeto.
      const kept = project.evaluators.filter((e) => e.available);
      const pool = (ACTIVE_BY_COURSE[project.course.id] ?? []).filter(
        (id) => !kept.some((e) => e.user_id === id),
      );
      const added = pool.slice(0, Math.max(0, NEEDED - kept.length)).map((id) => evaluator(id));
      return HttpResponse.json(save({ ...project, evaluators: [...kept, ...added] }));
    }),
  ];
}
