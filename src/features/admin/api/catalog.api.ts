/** Catálogos do administrador: cursos (RF47) e ODS (RF48). */
import { http } from '@/shared/lib/http';
import type { AdminCourse, AdminSdg, CourseWrite, SdgWrite } from '../types';

export async function fetchAllCourses(): Promise<AdminCourse[]> {
  const { data } = await http.get<AdminCourse[]>('/api/admin/courses');
  return data;
}

export async function createCourse(input: CourseWrite): Promise<AdminCourse> {
  const { data } = await http.post<AdminCourse>('/api/admin/courses', input);
  return data;
}

export async function updateCourse(
  courseId: number,
  input: Partial<CourseWrite>,
): Promise<AdminCourse> {
  const { data } = await http.patch<AdminCourse>(`/api/admin/courses/${courseId}`, input);
  return data;
}

export async function deleteCourse(courseId: number): Promise<void> {
  await http.delete(`/api/admin/courses/${courseId}`);
}

export async function fetchAllSdgs(): Promise<AdminSdg[]> {
  const { data } = await http.get<AdminSdg[]>('/api/admin/sdgs');
  return data;
}

export async function createSdg(input: SdgWrite): Promise<AdminSdg> {
  const { data } = await http.post<AdminSdg>('/api/admin/sdgs', input);
  return data;
}

/** O número é imutável: o PATCH não o aceita. */
export async function updateSdg(
  sdgId: number,
  input: Partial<Omit<SdgWrite, 'number'>>,
): Promise<AdminSdg> {
  const { data } = await http.patch<AdminSdg>(`/api/admin/sdgs/${sdgId}`, input);
  return data;
}

export async function deleteSdg(sdgId: number): Promise<void> {
  await http.delete(`/api/admin/sdgs/${sdgId}`);
}
