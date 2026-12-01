import { useQuery } from '@tanstack/react-query';
import { fetchTeacherProjects } from '../api/teacher-projects.api';

export const teacherProjectsKey = ['deliveries', 'teacher', 'projects'] as const;

export function useTeacherProjects() {
  return useQuery({ queryKey: teacherProjectsKey, queryFn: fetchTeacherProjects });
}
