import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { studentDashboardKey, type StudentDashboard } from '@/features/teams';
import {
  fetchProjectOptions,
  fetchProjectRevisions,
  fetchTeamProject,
  saveProjectDetails,
  selectProjectCategory,
  selectProjectChallenge,
} from '../api/project.api';
import type { Project, ProjectWrite } from '../types';

export const teamProjectKey = (teamId: number) => ['teams', teamId, 'project'] as const;
export const projectRevisionsKey = (projectId: number) =>
  ['projects', projectId, 'revisions'] as const;
export const projectOptionsKey = (teamId: number) =>
  ['teams', teamId, 'project', 'options'] as const;

function syncProjectCache(
  queryClient: ReturnType<typeof useQueryClient>,
  teamId: number,
  project: Project,
) {
  queryClient.setQueryData(teamProjectKey(teamId), project);
  queryClient.setQueryData<StudentDashboard>(studentDashboardKey, (dashboard) =>
    dashboard
      ? {
          ...dashboard,
          project: {
            id: project.id,
            title: project.title,
            summary: project.summary,
            status: project.status,
            challenge: project.challenge,
          },
        }
      : dashboard,
  );
  void queryClient.invalidateQueries({ queryKey: studentDashboardKey });
  void queryClient.invalidateQueries({ queryKey: projectRevisionsKey(project.id) });
}

/** Alterações dos textos do projeto, a mais recente primeiro. */
export function useProjectRevisions(projectId: number) {
  return useQuery({
    queryKey: projectRevisionsKey(projectId),
    queryFn: () => fetchProjectRevisions(projectId),
  });
}

/** Projeto cadastrado da equipe (null enquanto não houver). */
export function useTeamProject(teamId: number | undefined, { enabled = true } = {}) {
  return useQuery({
    queryKey: teamProjectKey(teamId ?? 0),
    queryFn: () => fetchTeamProject(teamId as number),
    enabled: enabled && teamId != null,
  });
}

/** Desafios (com a ODS) e categorias elegíveis para a equipe. */
export function useProjectOptions(teamId: number | undefined, { enabled = true } = {}) {
  return useQuery({
    queryKey: projectOptionsKey(teamId ?? 0),
    queryFn: () => fetchProjectOptions(teamId as number),
    enabled: enabled && teamId != null,
  });
}

/** Passo 1: seleciona o desafio (e cria o projeto caso ainda não exista). */
export function useSelectProjectChallenge(teamId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (challengeId: number) =>
      selectProjectChallenge(teamId, { challenge_id: challengeId }),
    onSuccess: (project) => syncProjectCache(queryClient, teamId, project),
  });
}

/**
 * Conclui ou atualiza o projeto seguindo a ordem exigida pelo contrato:
 * 1. desafio (se ainda não salvo ou alterado) -> 2. dados -> 3. categoria.
 * Com `textsOnly` (depois da formação), desafio e categoria estão travados: só os dados.
 */
export function useRegisterProject(teamId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: ProjectWrite & { textsOnly?: boolean }) => {
      const { challenge_id, category_id, textsOnly, ...details } = input;
      if (textsOnly) return saveProjectDetails(teamId, details);
      const current = queryClient.getQueryData<Project | null>(teamProjectKey(teamId));
      if (!current || current.challenge?.id !== challenge_id) {
        await selectProjectChallenge(teamId, { challenge_id });
      }
      await saveProjectDetails(teamId, details);
      return selectProjectCategory(teamId, { category_id });
    },
    onSuccess: (project) => {
      syncProjectCache(queryClient, teamId, project);
    },
    // A recusa pode ter mudado o prazo (details_editable_until).
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: teamProjectKey(teamId), exact: true });
    },
  });
}
