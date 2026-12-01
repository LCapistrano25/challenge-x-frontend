/** Catálogos do administrador: cursos (RF47) e ODS (RF48). */
import { http, HttpResponse } from 'msw';
import type { AdminCourse, AdminSdg } from '@/features/admin';
import { ADMIN_COURSES } from './admin-registry';

const sdg = (number: number, title: string): AdminSdg => ({
  id: number,
  number,
  title,
  description: null,
  icon: null,
  active: true,
});

const initialCourses = structuredClone(ADMIN_COURSES);
let sdgs: AdminSdg[] = [];

export function resetCatalogMock() {
  ADMIN_COURSES.splice(0, ADMIN_COURSES.length, ...structuredClone(initialCourses));
  sdgs = [sdg(2, 'Fome Zero'), sdg(3, 'Saúde e Bem-Estar')];
}
resetCatalogMock();

const error = (status: number, code: string, message: string) =>
  HttpResponse.json({ error: { code, message, details: null } }, { status });
const missing = () => error(404, 'not_found', 'Registro não encontrado.');

export function adminCatalogHandlers(deny: () => Response | null) {
  const taken = (name: string, id?: number) =>
    ADMIN_COURSES.some((c) => c.id !== id && c.name === name);

  return [
    http.get('*/api/admin/courses', () => deny() ?? HttpResponse.json(ADMIN_COURSES)),
    http.post('*/api/admin/courses', async ({ request }) => {
      const denied = deny();
      if (denied) return denied;
      const body = (await request.json()) as Omit<AdminCourse, 'id'>;
      if (taken(body.name)) return error(409, 'course_name_taken', 'Nome de curso repetido.');
      const created = { ...body, active: body.active ?? true, id: 900 + ADMIN_COURSES.length };
      ADMIN_COURSES.push(created);
      return HttpResponse.json(created, { status: 201 });
    }),
    http.patch('*/api/admin/courses/:id', async ({ params, request }) => {
      const denied = deny();
      if (denied) return denied;
      const course = ADMIN_COURSES.find((c) => c.id === Number(params.id));
      if (!course) return missing();
      const body = (await request.json()) as Partial<AdminCourse>;
      if (body.name && taken(body.name, course.id)) {
        return error(409, 'course_name_taken', 'Nome de curso repetido.');
      }
      Object.assign(course, body);
      return HttpResponse.json(course);
    }),
    http.delete('*/api/admin/courses/:id', ({ params }) => {
      const denied = deny();
      if (denied) return denied;
      const index = ADMIN_COURSES.findIndex((c) => c.id === Number(params.id));
      if (index < 0) return missing();
      if (ADMIN_COURSES[index]!.id <= 5) {
        return error(409, 'course_in_use', 'O curso está em uso.');
      }
      ADMIN_COURSES.splice(index, 1);
      return new HttpResponse(null, { status: 204 });
    }),

    http.get('*/api/admin/sdgs', () => deny() ?? HttpResponse.json(sdgs)),
    http.post('*/api/admin/sdgs', async ({ request }) => {
      const denied = deny();
      if (denied) return denied;
      const body = (await request.json()) as Omit<AdminSdg, 'id'>;
      if (sdgs.some((s) => s.number === body.number)) {
        return error(409, 'sdg_number_taken', 'Número de ODS repetido.');
      }
      const created = { ...body, id: body.number, active: body.active ?? true };
      sdgs = [...sdgs, created].sort((a, b) => a.number - b.number);
      return HttpResponse.json(created, { status: 201 });
    }),
    http.patch('*/api/admin/sdgs/:id', async ({ params, request }) => {
      const denied = deny();
      if (denied) return denied;
      const found = sdgs.find((s) => s.id === Number(params.id));
      if (!found) return missing();
      Object.assign(found, await request.json());
      return HttpResponse.json(found);
    }),
    http.delete('*/api/admin/sdgs/:id', ({ params }) => {
      const denied = deny();
      if (denied) return denied;
      // A ODS 2 faz o papel de "já usada numa edição".
      if (Number(params.id) === 2) return error(409, 'sdg_in_use', 'A ODS está em uso.');
      sdgs = sdgs.filter((s) => s.id !== Number(params.id));
      return new HttpResponse(null, { status: 204 });
    }),
  ];
}
