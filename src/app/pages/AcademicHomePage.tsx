import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { NotificationsCard, useNotifications } from '@/features/notifications';
import { formatDateBR } from '@/features/projects';
import {
  HelpResources,
  NEWS,
  NewsList,
  ProjectCarousel,
  StageTimeline,
  editionLabel,
  useCurrentEdition,
  usePublicProjects,
} from '@/features/public-panel';
import {
  InactiveTeamAlert,
  InvitationsCard,
  JourneyCard,
  NoTeamStatusCards,
  TeamMembersCard,
  TeamStartCard,
  describeFormationDeadline,
  describeRequirement,
  describeTeamError,
  type DeliverableStatus,
  getFormationDeadline,
  useMyPendingInvitations,
  useMyPendingJoinRequests,
  useRespondInvitation,
  useStudentDashboard,
  type Invitation,
} from '@/features/teams';
import { usePageHeader } from '@/app/layouts/page-header-context';
import { currentStage, isLastDay, nextStage } from '@/shared/lib/stage-timeline';
import type { StageSchedule } from '@/shared/types/api';
import { Alert, Badge, Button, ButtonLink, EmptyState, Spinner, notify } from '@/shared/ui';
import styles from './AcademicHomePage.module.css';

const PROJECTS_ON_HOME = { page_size: 8 } as const;
const NOTIFICATIONS_ON_HOME = { page_size: 3 } as const;
const STUDENT_FAQ = { to: '/academico/duvidas', label: 'Perguntas frequentes' };

const DELIVERY_TEXT: Record<DeliverableStatus, string> = {
  SUBMITTED: 'Entrega enviada',
  NOT_SUBMITTED: 'Entrega ainda não enviada',
  NOT_DELIVERED: 'Prazo encerrado sem envio',
};

const formatDeadline = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    dateStyle: 'short',
    timeStyle: 'short',
  });

interface SectionQuery {
  data?: unknown;
  error: unknown;
  isLoading: boolean;
  refetch: () => unknown;
}

/**
 * Carregamento/erro de uma seção, sem derrubar o resto da página. Se uma nova busca falhar
 * e já houver dados em tela, eles continuam visíveis (o erro só aparece sem dados).
 */
function SectionState({
  query,
  label,
  children,
}: {
  query: SectionQuery;
  label: string;
  children: ReactNode;
}) {
  if (query.data !== undefined) return <>{children}</>;
  if (query.isLoading) return <Spinner label={`Carregando ${label}…`} />;
  if (query.error) {
    return (
      <Alert
        tone="danger"
        title={`Não foi possível carregar ${label}.`}
        action={
          <Button variant="secondary" size="small" onClick={() => void query.refetch()}>
            Tentar novamente
          </Button>
        }
      >
        Verifique sua conexão e tente de novo.
      </Alert>
    );
  }
  return <>{children}</>;
}

/**
 * Notícias ainda não têm página própria (P-35): cada "Leia mais" leva ao conteúdo
 * relacionado que já existe na área acadêmica, e "Ver todas" não aparece.
 */
function academicNews(noticeUrl: string | null) {
  const href: Record<string, string | undefined> = {
    'edital-publicado': noticeUrl ?? undefined,
    'preparar-submissao': '/academico/duvidas',
    'canal-duvidas': '/academico/duvidas',
  };
  return NEWS.map((item) => ({ ...item, href: item.href ?? href[item.id] }));
}

/**
 * Home do aluno sem equipe (Figma: 03 - Acadêmico › Home — sem equipe, 551:11696).
 * Convites: GET /api/me/invitations e POST /api/invitations/{id}/respond (RF23);
 * solicitação enviada: GET /api/me/join-requests (RF24).
 */
function TeamlessHome({
  formationDeadline,
  noticeUrl,
}: {
  formationDeadline: string | null;
  noticeUrl: string | null;
}) {
  const invitations = useMyPendingInvitations();
  const joinRequests = useMyPendingJoinRequests();
  const notifications = useNotifications(NOTIFICATIONS_ON_HOME);
  const respond = useRespondInvitation();
  const pending = invitations.data ?? [];
  const sentRequest = joinRequests.data?.[0] ?? null;

  function handleRespond(invitation: Invitation, status: 'ACCEPTED' | 'DECLINED') {
    respond.mutate(
      { id: invitation.id, status },
      {
        onSuccess: () =>
          notify.success(
            status === 'ACCEPTED'
              ? `Você entrou na equipe ${invitation.team.name}.`
              : `Convite da equipe ${invitation.team.name} recusado.`,
          ),
        onError: (error) =>
          notify.error(describeTeamError(error, 'Não foi possível responder ao convite.')),
      },
    );
  }

  return (
    <>
      <div>
        <NoTeamStatusCards
          invitationsCount={pending.length}
          formationDeadline={formationDeadline}
        />
      </div>

      <div className={styles.startRow}>
        <TeamStartCard formationDeadline={formationDeadline} />
        <SectionState query={notifications} label="as notificações">
          <NotificationsCard
            notifications={notifications.data?.results ?? []}
            action={
              noticeUrl ? (
                <ButtonLink to={noticeUrl} variant="ghost" size="large">
                  Ver regulamento
                </ButtonLink>
              ) : undefined
            }
          />
        </SectionState>
      </div>

      <div>
        <SectionState query={invitations} label="os convites">
          <InvitationsCard
            invitations={pending}
            sentRequest={sentRequest}
            formationDeadline={formationDeadline}
            busyInvitationId={respond.isPending ? respond.variables?.id : null}
            onRespond={handleRespond}
          />
        </SectionState>
      </div>

      <div>
        <JourneyCard formationDeadline={formationDeadline} />
      </div>
    </>
  );
}

/**
 * Home do perfil Acadêmico (task #9, Figma: 03 - Acadêmico › HOME - DESK).
 * Fontes (docs/api/openapi.yaml):
 * - GET /api/me/dashboard          → equipe, pendências, prazo e cronograma (PROPOSTO, P-23)
 * - GET /api/public/editions/current → edição e regulamento
 * - GET /api/public/projects        → vitrine
 * - GET /api/notifications          → notificações
 * Notícias ainda não existem na API (P-35) e vêm de conteúdo estático.
 */
export function AcademicHomePage() {
  const { user } = useAuth();
  const dashboard = useStudentDashboard();
  const currentEdition = useCurrentEdition();
  const projects = usePublicProjects(PROJECTS_ON_HOME);
  const teamless = dashboard.data !== undefined && !dashboard.data.team;
  const notifications = useNotifications(NOTIFICATIONS_ON_HOME);

  const firstName = user?.name.trim().split(/\s+/)[0];
  const teamName = dashboard.data?.team?.name;
  const edition = dashboard.data?.edition ?? currentEdition.data?.edition;
  usePageHeader(
    firstName ? `Olá, ${firstName}!` : 'Olá!',
    teamName && edition
      ? `${teamName.startsWith('Equipe') ? teamName : `Equipe ${teamName}`} · Edição ${editionLabel(edition)}`
      : 'Bem-vindo ao seu painel de acompanhamento.',
  );
  const noticeUrl = currentEdition.data?.regulation_url ?? null;
  const timeline =
    dashboard.data?.stages.map((item) => item.stage) ?? currentEdition.data?.stages ?? [];

  return (
    <div className={`page-flush ${styles.page}`}>
      {/* A edição em si aparece no cabeçalho; aqui só o erro de carregá-la. */}
      <SectionState query={currentEdition} label="a edição vigente">
        {null}
      </SectionState>

      {teamless && dashboard.data && (
        <TeamlessHome
          formationDeadline={getFormationDeadline(dashboard.data)}
          noticeUrl={noticeUrl}
        />
      )}

      {!teamless && (
        <TeamHomeSections
          dashboard={dashboard}
          notifications={notifications}
          projects={projects}
          timeline={timeline}
          noticeUrl={noticeUrl}
        />
      )}
    </div>
  );
}

/** Primeiro bloco da home: o que está acontecendo agora, até quando e o cronograma. */
function CurrentStageCard({
  timeline,
  delivery,
  teamEndsAt,
  showProject,
}: {
  timeline: StageSchedule[];
  delivery: (stageId: number) => DeliverableStatus | null | undefined;
  /** Prazo da equipe, com a prorrogação (#368). */
  teamEndsAt: (stageId: number) => string | null | undefined;
  showProject: boolean;
}) {
  const current = currentStage(timeline, teamEndsAt);
  const status = current && showProject ? delivery(current.id) : null;
  const deadline = (stage: StageSchedule) => teamEndsAt(stage.id) ?? stage.ends_at;
  const next = nextStage(timeline, teamEndsAt);

  return (
    <section className={styles.card} aria-label="Etapa atual">
      <div className={styles.stageHead}>
        <div className={styles.stageText}>
          <span className={styles.muted}>Etapa atual</span>
          <h2 className={styles.stageName}>
            {current ? current.name : 'Nenhuma etapa em andamento'}
          </h2>
          {current && (
            <p className={styles.muted}>
              até {formatDeadline(deadline(current))}
              {status && ` · ${DELIVERY_TEXT[status]}`}{' '}
              {isLastDay(deadline(current)) && <Badge tone="warning">Último dia</Badge>}
            </p>
          )}
          {next && (
            <p className={styles.muted}>
              Próximo prazo: {next.name} até {formatDateBR(deadline(next))}
            </p>
          )}
        </div>
        {showProject && (
          <ButtonLink to="/academico/projeto" size="large">
            Ver meu projeto
          </ButtonLink>
        )}
      </div>
      <StageTimeline stages={timeline} />
    </section>
  );
}

/** "4 de 6 integrantes · 3 pendências · formação: 5 dias" */
function teamSummary(dashboard: NonNullable<ReturnType<typeof useStudentDashboard>['data']>) {
  const members = dashboard.team?.members.length ?? 0;
  const pending = dashboard.pending_actions.length;
  const deadline = getFormationDeadline(dashboard);
  const formation = deadline ? describeFormationDeadline(deadline).value : 'Encerrado';
  return [
    dashboard.max_members != null
      ? `${members} de ${dashboard.max_members} integrantes`
      : `${members} integrantes`,
    pending === 0
      ? 'nenhuma ação pendente'
      : pending === 1
        ? '1 ação pendente'
        : `${pending} ações pendentes`,
    formation !== 'Encerrado' && `formação: ${formation}`,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Home de quem já tem equipe: primeiro o que pede ação, depois contexto e institucional. */
function TeamHomeSections({
  dashboard,
  notifications,
  projects,
  timeline,
  noticeUrl,
}: {
  dashboard: ReturnType<typeof useStudentDashboard>;
  notifications: ReturnType<typeof useNotifications>;
  projects: ReturnType<typeof usePublicProjects>;
  timeline: StageSchedule[];
  noticeUrl: string | null;
}) {
  const team = dashboard.data?.team ?? null;
  // Equipe inativa não tem formação a completar nem pendências a resolver.
  const inactive = team !== null && team.status !== 'ACTIVE';
  const projectsHead = (
    <div className={styles.sectionHead}>
      <h2 id="projects-title" className={styles.sectionTitle}>
        Projetos da edição
      </h2>
      <Link to="/projetos" className={styles.all}>
        Ver todos os projetos <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
  return (
    <>
      <SectionState query={dashboard} label="sua equipe">
        {inactive && <InactiveTeamAlert team={team} />}

        {!inactive && dashboard.data && dashboard.data.incomplete_requirements.length > 0 && (
          <Alert tone="warning" title="Sua equipe ainda está incompleta.">
            <ul className={styles.requirements}>
              {dashboard.data.incomplete_requirements.map((requirement) => (
                <li key={requirement}>{describeRequirement(requirement)}.</li>
              ))}
            </ul>
          </Alert>
        )}
      </SectionState>

      {timeline.length > 0 && (
        <CurrentStageCard
          timeline={timeline}
          delivery={(stageId) =>
            dashboard.data?.stages.find((item) => item.stage.id === stageId)?.deliverable_status
          }
          teamEndsAt={(stageId) =>
            dashboard.data?.stages.find((item) => item.stage.id === stageId)?.team_ends_at
          }
          showProject={team !== null && !inactive}
        />
      )}

      <div className={styles.teamRow}>
        <SectionState query={notifications} label="as notificações">
          <NotificationsCard notifications={notifications.data?.results ?? []} />
        </SectionState>
        {team && (
          <TeamMembersCard
            members={team.members}
            summary={!inactive && dashboard.data ? teamSummary(dashboard.data) : undefined}
          />
        )}
      </div>

      <section className={styles.projects} aria-labelledby="projects-title">
        <SectionState query={projects} label="os projetos">
          {projects.data && projects.data.results.length > 0 ? (
            <ProjectCarousel
              projects={projects.data.results}
              total={projects.data.count}
              header={projectsHead}
            />
          ) : (
            <>
              {projectsHead}
              <EmptyState
                title="Nenhum projeto publicado ainda"
                description="Os projetos aparecem aqui assim que as equipes os cadastrarem."
              />
            </>
          )}
        </SectionState>
      </section>

      <div className={styles.infoRow}>
        <NewsList items={academicNews(noticeUrl)} />
        <HelpResources rulesUrl={noticeUrl} faq={STUDENT_FAQ} />
      </div>
    </>
  );
}
