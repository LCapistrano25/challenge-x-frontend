import { http } from '@/shared/lib/http';
import type { CourseSummary, Paginated } from '@/shared/types/api';

/** TeacherAdmin */
export interface Teacher {
  user_id: string;
  name: string;
  email: string;
  active: boolean;
  courses: { course: CourseSummary; active: boolean; is_coordinator: boolean }[];
  created_at: string;
  updated_at: string;
}

/** TeacherAdminUpdate (ao menos um campo). Vínculos não listados permanecem como estão. */
export interface TeacherUpdate {
  name?: string;
  /** is_coordinator omitido mantém a marca; true só com active=true. */
  courses?: { course_id: number; active: boolean; is_coordinator?: boolean }[];
}

export interface TeachersQuery {
  search?: string;
  active?: boolean;
  course_id?: number;
  page?: number;
  page_size?: number;
}

/** GET /api/admin/teachers */
export async function fetchTeachers(params: TeachersQuery): Promise<Paginated<Teacher>> {
  const { data } = await http.get<Paginated<Teacher>>('/api/admin/teachers', { params });
  return data;
}

/** Coordenador atual do curso, pela lista de professores vinculados a ele (a API limita a 100). */
export async function fetchCourseCoordinator(courseId: number): Promise<Teacher | null> {
  for (let page = 1; ; page += 1) {
    const data = await fetchTeachers({ course_id: courseId, page, page_size: 100 });
    const found = data.results.find((teacher) =>
      teacher.courses.some((l) => l.course.id === courseId && l.is_coordinator),
    );
    if (found || !data.next) return found ?? null;
  }
}

/** PATCH /api/admin/teachers/{user_id} — o e-mail não é editável. */
export async function updateTeacher(userId: string, input: TeacherUpdate): Promise<Teacher> {
  const { data } = await http.patch<Teacher>(`/api/admin/teachers/${userId}`, input);
  return data;
}

/** PATCH /api/admin/teachers/{user_id}/status */
export async function setTeacherStatus(userId: string, active: boolean): Promise<void> {
  await http.patch(`/api/admin/teachers/${userId}/status`, { active });
}
