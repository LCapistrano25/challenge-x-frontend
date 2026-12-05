import { http, HttpResponse } from 'msw';
import type { Teacher, TeacherUpdate } from '@/features/admin';

// Professores (ADMIN). Estado em memória, reiniciado nos testes.

interface Context {
  courses: { id: number; name: string }[];
  /** Resposta 403 quando a sessão simulada não é de administrador. */
  deny: () => Response | null;
}

const STAMP = '2026-10-22T16:00:00Z';
const PEOPLE: [string, number, boolean][] = [
  ['Carla Mendes', 1, true],
  ['Helena Costa', 2, true],
  ['Marcos Lima', 3, false],
];

function initialState(courses: Context['courses']): Teacher[] {
  return PEOPLE.map(([name, courseId, active], index) => ({
    user_id: `00000000-0000-4000-8000-00000000000${index + 1}`,
    name,
    email: `${name.toLowerCase().replace(' ', '.')}@docentes.universidade.edu.br`,
    active,
    courses: [
      { course: courses.find((c) => c.id === courseId)!, active: true, is_coordinator: false },
    ],
    created_at: STAMP,
    updated_at: STAMP,
  }));
}

let teachers: Teacher[] | null = null;

export function resetAdminTeachersMock() {
  teachers = null;
}

const notFound = () =>
  HttpResponse.json(
    { error: { code: 'not_found', message: 'Professor não encontrado.', details: null } },
    { status: 404 },
  );

export function adminTeacherHandlers({ courses, deny }: Context) {
  const all = () => (teachers ??= initialState(courses));
  const find = (id: unknown) => all().find((t) => t.user_id === id);

  return [
    http.get('*/api/admin/teachers', ({ request }) => {
      const denied = deny();
      if (denied) return denied;
      const query = new URL(request.url).searchParams;
      const search = (query.get('search') ?? '').toLowerCase();
      const active = query.get('active');
      const courseId = query.get('course_id');
      const found = all().filter(
        (t) =>
          `${t.name} ${t.email}`.toLowerCase().includes(search) &&
          (active === null || String(t.active) === active) &&
          (!courseId || t.courses.some((l) => l.active && l.course.id === Number(courseId))),
      );
      const size = Number(query.get('page_size') ?? 20);
      const start = (Number(query.get('page') ?? 1) - 1) * size;
      return HttpResponse.json({
        count: found.length,
        next: null,
        previous: null,
        results: found.slice(start, start + size),
      });
    }),
    http.patch('*/api/admin/teachers/:id', async ({ params, request }) => {
      const denied = deny();
      if (denied) return denied;
      const teacher = find(params.id);
      if (!teacher) return notFound();
      const body = (await request.json()) as TeacherUpdate;
      if (body.name) teacher.name = body.name;
      for (const { course_id, active, is_coordinator } of body.courses ?? []) {
        let link = teacher.courses.find((l) => l.course.id === course_id);
        if (!link) {
          link = {
            course: courses.find((c) => c.id === course_id)!,
            active,
            is_coordinator: false,
          };
          teacher.courses.push(link);
        }
        link.active = active;
        // Um coordenador por curso; desativar o vínculo tira a marca.
        if (is_coordinator) {
          for (const other of all().flatMap((t) => t.courses)) {
            if (other.course.id === course_id) other.is_coordinator = false;
          }
        }
        link.is_coordinator = active && (is_coordinator ?? link.is_coordinator);
      }
      return HttpResponse.json(teacher);
    }),
    http.patch('*/api/admin/teachers/:id/status', async ({ params, request }) => {
      const denied = deny();
      if (denied) return denied;
      const teacher = find(params.id);
      if (!teacher) return notFound();
      teacher.active = ((await request.json()) as { active: boolean }).active;
      return HttpResponse.json({ user_id: teacher.user_id, active: teacher.active });
    }),
  ];
}
