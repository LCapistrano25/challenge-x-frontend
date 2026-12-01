import { http } from '@/shared/lib/http';
import type { CourseSummary, EditionSummary, Paginated } from '@/shared/types/api';

/** Segmento da rota de cada perfil gerenciado em /api/admin/{kind}. */
export type AdminUserKind = 'students' | 'teachers' | 'external-evaluators';

interface AdminUserBase {
  user_id: number;
  name: string;
  email: string;
  active: boolean;
  created_at: string;
  updated_at: string;
}

/** StudentAdmin */
export interface StudentAdmin extends AdminUserBase {
  registration_number: string;
  course: CourseSummary;
  term: number;
}

/** TeacherAdmin */
export interface TeacherAdmin extends AdminUserBase {
  courses: { course: CourseSummary; active: boolean }[];
}

/** ExternalEvaluatorAdmin */
export interface ExternalEvaluatorAdmin extends AdminUserBase {
  institution: string | null;
  editions: { edition: EditionSummary; course: CourseSummary | null }[];
}

export type AdminUser = StudentAdmin | TeacherAdmin | ExternalEvaluatorAdmin;

/** StudentAdminUpdate | TeacherAdminUpdate | ExternalEvaluatorAdminUpdate (ao menos um campo). */
export interface AdminUserUpdate {
  name?: string;
  registration_number?: string;
  course_id?: number;
  term?: number;
  institution?: string | null;
  courses?: { course_id: number; active: boolean }[];
}

export interface AdminUsersQuery {
  search?: string;
  active?: boolean;
  /** Só para alunos (CourseFilter). */
  course_id?: number;
  page?: number;
  page_size?: number;
}

/** GET /api/admin/{students|teachers|external-evaluators} — lista paginada com filtros. */
export async function fetchAdminUsers(kind: AdminUserKind, params: AdminUsersQuery) {
  const { data } = await http.get<Paginated<AdminUser>>(`/api/admin/${kind}`, { params });
  return data;
}

/** GET /api/admin/{kind}/{user_id} */
export async function fetchAdminUser(kind: AdminUserKind, userId: number) {
  const { data } = await http.get<AdminUser>(`/api/admin/${kind}/${userId}`);
  return data;
}

/** PATCH /api/admin/{kind}/{user_id} — o e-mail não é editável. */
export async function updateAdminUser(kind: AdminUserKind, userId: number, input: AdminUserUpdate) {
  const { data } = await http.patch<AdminUser>(`/api/admin/${kind}/${userId}`, input);
  return data;
}

/** PATCH /api/admin/{kind}/{user_id}/status — status explícito (UserStatusUpdate). */
export async function setAdminUserStatus(kind: AdminUserKind, userId: number, active: boolean) {
  const { data } = await http.patch<{ user_id: number; active: boolean }>(
    `/api/admin/${kind}/${userId}/status`,
    { active },
  );
  return data;
}

/** GET /api/courses — catálogo de cursos para os filtros e a edição de alunos. */
export async function fetchCourseOptions(): Promise<CourseSummary[]> {
  const { data } = await http.get<CourseSummary[]>('/api/courses');
  return data;
}
