import { http } from '@/shared/lib/http';
import type { Paginated } from '@/shared/types/api';
import type { TeacherProjectRow } from '../types';

/**
 * GET /api/teacher/projects (RF37) — projetos dos cursos vinculados, uma linha por etapa.
 * shortcut: só a primeira página de 100 (máximo do contrato); paginar se um professor passar disso.
 */
export async function fetchTeacherProjects(): Promise<Paginated<TeacherProjectRow>> {
  const { data } = await http.get<Paginated<TeacherProjectRow>>('/api/teacher/projects', {
    params: { page_size: 100 },
  });
  return data;
}
