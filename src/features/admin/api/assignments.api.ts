import { http } from '@/shared/lib/http';
import type { CourseSummary } from '@/shared/types/api';
import { fetchTeachers } from './teachers.api';

/** Avaliadores sorteados por projeto (RF37), conforme docs/api/openapi.yaml. */

/** ProjectEvaluators */
export interface ProjectEvaluators {
  project_id: number;
  /** Vazio quando a equipe ainda não deu título ao projeto. */
  title: string;
  team: { id: number; name: string; code: string };
  course: CourseSummary;
  evaluators: { user_id: number; name: string; available: boolean }[];
  /** Vagas sem avaliador disponível. */
  missing: number;
}

/** EvaluatorAssignments */
export interface EvaluatorAssignments {
  needed: number;
  projects: ProjectEvaluators[];
  teachers: { user_id: number; name: string; project_count: number }[];
}

/** GET /api/admin/editions/{edition_id}/evaluator-assignments */
export async function fetchAssignments(editionId: number): Promise<EvaluatorAssignments> {
  const { data } = await http.get<EvaluatorAssignments>(
    `/api/admin/editions/${editionId}/evaluator-assignments`,
  );
  return data;
}

/** POST /api/admin/projects/{project_id}/evaluators/{user_id}/replace */
export async function replaceEvaluator(
  projectId: number,
  userId: number,
  teacherId: number,
): Promise<ProjectEvaluators> {
  const { data } = await http.post<ProjectEvaluators>(
    `/api/admin/projects/${projectId}/evaluators/${userId}/replace`,
    { teacher_id: teacherId },
  );
  return data;
}

/** POST /api/admin/projects/{project_id}/evaluators/draw — sem corpo; preenche só as vagas. */
export async function drawEvaluators(projectId: number): Promise<ProjectEvaluators> {
  const { data } = await http.post<ProjectEvaluators>(
    `/api/admin/projects/${projectId}/evaluators/draw`,
  );
  return data;
}

/** Substitutos: professores ativos do curso (a API limita a 100 por página). */
export async function fetchSubstitutes(courseId: number) {
  const page = await fetchTeachers({ course_id: courseId, active: true, page_size: 100 });
  return page.results;
}
