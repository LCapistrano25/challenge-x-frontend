import type { ComponentType } from 'react';
import { Navigate, type RouteObject } from 'react-router-dom';
import {
  CompleteProfilePage,
  LoginPage,
  MicrosoftCallbackPage,
  TERMS_ACCEPT_PATH,
  TermsAcceptancePage,
} from '@/features/auth';
import { RequireOpenEdition } from '../guards/RequireOpenEdition';
import { RequireProfilePending } from '../guards/RequireProfilePending';
import { RequireRole } from '../guards/RequireRole';
import { RequireTermsPending } from '../guards/RequireTermsPending';
import { AppLayout } from '../layouts/AppLayout';
import { AuthLayout } from '../layouts/AuthLayout';
import { PublicLayout } from '../layouts/PublicLayout';
import { NAV_ITEMS, ROLE_AREA } from '@/app/config/navigation';
import { Spinner } from '@/shared/ui';
import { PagePlaceholder } from '@/shared/ui/dev/PagePlaceholder';
import { AcademicHomePage } from '../pages/AcademicHomePage';
import { TeacherHomePage } from '../pages/TeacherHomePage';
import { ErrorPage } from '../pages/ErrorPage';
import { ForbiddenPage } from '../pages/ForbiddenPage';
import { NotFoundPage } from '../pages/NotFoundPage';

/** Carrega a página sob demanda (code splitting por rota). */
function lazyPage<M extends Record<string, unknown>>(load: () => Promise<M>, name: keyof M) {
  return async () => ({ Component: (await load())[name] as ComponentType });
}

const auth = () => import('@/features/auth');
const projects = () => import('@/features/projects');
const teams = () => import('@/features/teams');
const deliveries = () => import('@/features/deliveries');
const evaluations = () => import('@/features/evaluations');
const support = () => import('@/features/support');
const admin = () => import('@/features/admin');
const publicPanel = () => import('@/features/public-panel');

/** Telas de acesso: moldura própria, sem sidebar. */
const authRoutes: RouteObject = {
  // Login em tema noite: sem barra superior; marca e ajuda ficam dentro da própria tela.
  element: <AuthLayout variant="night" showHeader={false} />,
  children: [
    { path: '/login', element: <LoginPage /> },
    { path: '/admin/login', element: <LoginPage adminOnly /> },
    { path: '/auth/microsoft/callback', element: <MicrosoftCallbackPage /> },
  ],
};

/**
 * Primeiro acesso de aluno e professor após o login Microsoft (obrigatório e único) e aceite
 * dos termos de quem já fez o cadastro. Cada guard só deixa passar quem tem a pendência.
 */
const profileRoutes: RouteObject = {
  element: <AuthLayout variant="photo" />,
  children: [
    {
      element: <RequireProfilePending />,
      children: [{ path: '/cadastro', element: <CompleteProfilePage /> }],
    },
    {
      element: <RequireTermsPending />,
      children: [{ path: TERMS_ACCEPT_PATH, element: <TermsAcceptancePage /> }],
    },
  ],
};

/** Área pública: vitrine, acervo e páginas de status. */
const publicRoutes: RouteObject = {
  element: <PublicLayout />,
  children: [
    { path: '/', lazy: lazyPage(publicPanel, 'PublicHomePage') },
    { path: '/projetos', lazy: lazyPage(publicPanel, 'ProjectShowcasePage') },
    { path: '/projetos/:projectId', lazy: lazyPage(projects, 'ProjectDetailPage') },
    { path: '/acervo', lazy: lazyPage(publicPanel, 'HistoricArchivePage') },
    { path: '/termos', element: <PagePlaceholder title="Termos de uso" /> },
    { path: '/privacidade', element: <PagePlaceholder title="Política de privacidade" /> },
    { path: '/acesso-negado', element: <ForbiddenPage /> },
    { path: '*', element: <NotFoundPage /> },
  ],
};

/** Áreas autenticadas, uma por perfil. */
const roleRoutes: RouteObject[] = [
  {
    element: <RequireRole allowedRoles={['STUDENT']} />,
    children: [
      {
        element: <AppLayout area={ROLE_AREA.STUDENT} nav={NAV_ITEMS.STUDENT} />,
        children: [
          {
            element: <RequireOpenEdition />,
            children: [
              { path: '/academico', element: <AcademicHomePage /> },
              { path: '/academico/equipe/buscar', lazy: lazyPage(teams, 'FindTeamPage') },
              { path: '/academico/equipe', lazy: lazyPage(teams, 'MyTeamPage') },
              {
                path: '/academico/projeto/novo',
                lazy: lazyPage(projects, 'ProjectRegistrationPage'),
              },
              { path: '/academico/projeto', lazy: lazyPage(projects, 'TeamProjectPage') },
              {
                path: '/academico/projeto/entrega',
                lazy: lazyPage(deliveries, 'SubmitDeliveryPage'),
              },
              {
                path: '/academico/projeto/entrega/confirmacao',
                lazy: lazyPage(deliveries, 'DeliveryConfirmationPage'),
              },
              {
                path: '/academico/avaliacao-membro',
                lazy: lazyPage(evaluations, 'MemberEvaluationPage'),
              },
              { path: '/academico/notas', lazy: lazyPage(evaluations, 'StudentScoresPage') },
            ],
          },
          { path: '/academico/perfil', lazy: lazyPage(auth, 'ProfilePage') },
          { path: '/academico/duvidas', lazy: lazyPage(support, 'HelpCenterPage') },
        ],
      },
    ],
  },
  {
    element: <RequireRole allowedRoles={['TEACHER']} />,
    children: [
      {
        element: <AppLayout area={ROLE_AREA.TEACHER} nav={NAV_ITEMS.TEACHER} />,
        children: [
          { path: '/professor', element: <TeacherHomePage /> },
          { path: '/professor/lideranca', lazy: lazyPage(teams, 'LeadershipApprovalPage') },
          { path: '/professor/integrantes', lazy: lazyPage(teams, 'MemberObservationsPage') },
          {
            path: '/professor/projetos/:projectId/etapas/:stageId',
            lazy: lazyPage(deliveries, 'DeliveryEvaluationPage'),
          },
        ],
      },
    ],
  },
  {
    element: <RequireRole allowedRoles={['EXTERNAL_EVALUATOR']} />,
    children: [
      {
        element: (
          <AppLayout area={ROLE_AREA.EXTERNAL_EVALUATOR} nav={NAV_ITEMS.EXTERNAL_EVALUATOR} />
        ),
        children: [
          { path: '/avaliador', lazy: lazyPage(evaluations, 'FinalistProjectsPage') },
          {
            path: '/avaliador/projetos/:projectId',
            lazy: lazyPage(evaluations, 'FinalistProjectDetailPage'),
          },
          {
            path: '/avaliador/projetos/:projectId/avaliar',
            lazy: lazyPage(evaluations, 'EvaluationFormPage'),
          },
          { path: '/avaliador/avaliacoes', lazy: lazyPage(evaluations, 'MyEvaluationsPage') },
        ],
      },
    ],
  },
  {
    element: <RequireRole allowedRoles={['ADMIN']} loginPath="/admin/login" />,
    children: [
      {
        element: <AppLayout area="Administração" nav={NAV_ITEMS.ADMIN} />,
        children: [
          { path: '/admin', lazy: lazyPage(admin, 'AdminDashboardPage') },
          { path: '/admin/equipes', lazy: lazyPage(admin, 'AdminTeamsPage') },
          { path: '/admin/equipes/:teamId', lazy: lazyPage(admin, 'AdminTeamDetailPage') },
          { path: '/admin/cursos-professores', lazy: lazyPage(admin, 'CoursesTeachersPage') },
          { path: '/admin/preparar-edicao', lazy: lazyPage(admin, 'PrepareEditionPage') },
          { path: '/admin/edicoes', lazy: lazyPage(admin, 'EditionsPage') },
          { path: '/admin/edicoes/:editionId', lazy: lazyPage(admin, 'EditionDetailPage') },
          { path: '/admin/professores', lazy: lazyPage(admin, 'TeachersPage') },
          { path: '/admin/usuarios', lazy: lazyPage(admin, 'UsersPage') },
          { path: '/admin/chamados', lazy: lazyPage(admin, 'SupportTicketsPage') },
          { path: '/admin/ods-desafios', lazy: lazyPage(admin, 'OdsChallengesPage') },
          { path: '/admin/etapas', lazy: lazyPage(admin, 'StagesPage') },
          { path: '/admin/etapas/nova', lazy: lazyPage(admin, 'StageFormPage') },
          { path: '/admin/etapas/:stageId', lazy: lazyPage(admin, 'StageFormPage') },
          {
            path: '/admin/etapas/:stageId/avaliacao',
            lazy: lazyPage(admin, 'StageEvaluationPage'),
          },
          { path: '/admin/criterios-rubricas', lazy: lazyPage(admin, 'CriteriaRubricsPage') },
          // Rubricas e pontuações passaram para Etapas (avaliação de cada etapa).
          {
            path: '/admin/criterios-rubricas/rubricas',
            element: <Navigate to="/admin/etapas" replace />,
          },
          {
            path: '/admin/criterios-rubricas/pontuacoes',
            element: <Navigate to="/admin/etapas" replace />,
          },
          { path: '/admin/distribuicao', lazy: lazyPage(admin, 'ProjectEvaluatorsPage') },
          { path: '/admin/avaliadores', lazy: lazyPage(admin, 'EvaluatorsPage') },
          { path: '/admin/avaliacao-final', lazy: lazyPage(admin, 'FinalFormPage') },
          { path: '/admin/resultado', lazy: lazyPage(admin, 'ResultsPage') },
          { path: '/admin/avaliadores/novo', lazy: lazyPage(admin, 'EvaluatorInvitePage') },
          { path: '/admin/avaliadores/:linkId', lazy: lazyPage(admin, 'EvaluatorManagePage') },
        ],
      },
    ],
  },
];

export const routes: RouteObject[] = [
  {
    // Raiz sem path: concentra o tratamento de erro e o fallback do carregamento inicial.
    errorElement: <ErrorPage />,
    hydrateFallbackElement: <Spinner label="Carregando a plataforma…" />,
    children: [authRoutes, profileRoutes, publicRoutes, ...roleRoutes],
  },
];
