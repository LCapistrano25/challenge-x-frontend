import { Link, Navigate } from 'react-router-dom';
import {
  describeMembersBadge,
  findLeader,
  formatLongDate,
  getFormationWindow,
  hasActiveExtension,
  useStudentDashboard,
  type StudentDashboard,
  type Team,
  InactiveTeamAlert,
} from '@/features/teams';
import { usePageHeader } from '@/shared/lib/page-header';
import { toTimelineSteps } from '@/shared/lib/stage-timeline';
import { Alert, Button, ButtonLink, EmptyState, Spinner, Stepper } from '@/shared/ui';
import { ProjectDetailFields } from '../components/ProjectDetailFields';
import { ProjectHistory } from '../components/ProjectHistory';
import { ProjectInfoCard } from '../components/ProjectInfoCard';
import { ProjectSummaryCard } from '../components/ProjectSummaryCard';
import { StageDeliveryList } from '../components/StageDeliveryList';
import { useProjectDeliverables } from '../hooks/useProjectDeliverables';
import { useTeamProject } from '../hooks/useProjectRegistration';
import { getProjectMetrics, gradedStageIds } from '../lib/deliverables';
import { isMissingOnlyCategory, isProjectIncomplete } from '../lib/project-registration';
import {
  EDIT_PROJECT_PATH,
  describeProjectContext,
  describeResponsibles,
  submitDeliveryPath,
} from '../lib/team-project';
import type { Project } from '../types';
import styles from '../components/TeamProject.module.css';

function Footer() {
  return (
    <footer className={styles.footer}>
      <p>Desafio X · Programa de inovação acadêmica</p>
      <p>
        {formatLongDate(new Date())} · <Link to="/academico/duvidas">Regulamento e ajuda</Link>
      </p>
    </footer>
  );
}

function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <Alert
      tone="danger"
      title={`Não foi possível carregar ${what}.`}
      action={
        <Button variant="secondary" size="small" onClick={onRetry}>
          Tentar de novo
        </Button>
      }
    >
      Verifique sua conexão e tente novamente.
    </Alert>
  );
}

/**
 * Projeto da equipe (task #13, Figma: 03 - Acadêmico › "Projeto — cadastrado", líder 551:12364 e
 * participante 555:8606). Resumo do projeto, indicadores, entregas por etapa (com histórico de
 * versões e aviso de reenvio) e cronograma da edição. Só a liderança envia as entregas e
 * edita os dados cadastrais.
 *
 * Fontes (docs/api/openapi.yaml):
 * - GET /api/me/dashboard                    → equipe, papel e cronograma (PROPOSTO, P-23)
 * - GET /api/teams/{id}/project              → projeto (404 = ainda não cadastrado)
 * - GET /api/projects/{id}/deliverables      → etapas, campos, status e versões (RF31)
 * - GET /api/projects/{id}/revisions         → histórico de alterações dos textos (RF30)
 * Propostas pendentes no back-end: descrição/orientação da etapa, parecer da orientação
 * (Aprovada / Ajustes solicitados) e Project.updated_by (ver api/README.md).
 */
export function TeamProjectPage() {
  usePageHeader(
    'Projeto da equipe',
    'Acompanhe as etapas, consulte os envios e mantenha seu projeto atualizado.',
  );

  const dashboard = useStudentDashboard();
  const team = dashboard.data?.team ?? null;
  const isLeader = dashboard.data?.is_leader === true;
  const project = useTeamProject(team?.id);

  if (dashboard.isPending || (team && project.isPending)) {
    return (
      <div className={`page-flush ${styles.page}`}>
        <Spinner label="Carregando o projeto…" />
      </div>
    );
  }

  if (!dashboard.data) {
    return (
      <div className={`page-flush ${styles.page}`}>
        <LoadError what="o projeto da equipe" onRetry={() => void dashboard.refetch()} />
      </div>
    );
  }

  if (!team) {
    return (
      <div className={`page-flush ${styles.page}`}>
        <EmptyState
          title="Você ainda não participa de uma equipe"
          description="O projeto é acompanhado pela equipe. Crie uma equipe ou entre em uma para participar."
          action={<ButtonLink to="/academico/equipe/buscar">Encontrar equipe</ButtonLink>}
        />
        <Footer />
      </div>
    );
  }

  if (project.data === undefined) {
    return (
      <div className={`page-flush ${styles.page}`}>
        <LoadError what="o projeto da equipe" onRetry={() => void project.refetch()} />
      </div>
    );
  }

  // Só falta o eixo e ele já não pode ser escolhido: a equipe segue pela página do projeto
  // (com o aviso) em vez de voltar ao cadastro, que não consegue completá-lo.
  const axisLocked =
    project.data != null &&
    isMissingOnlyCategory(project.data) &&
    project.data.details_editable_until !== null &&
    !hasActiveExtension(team.formation_extended_until) &&
    getFormationWindow(dashboard.data.stages.map((item) => item.stage)).status === 'CLOSED';

  if (!project.data || (isProjectIncomplete(project.data) && !axisLocked)) {
    // O líder segue para o cadastro (task #12); os demais aguardam a liderança.
    if (isLeader && team.status === 'ACTIVE') {
      return <Navigate to="/academico/projeto/novo" replace />;
    }
    return (
      <div className={`page-flush ${styles.page}`}>
        {team.status !== 'ACTIVE' && <InactiveTeamAlert team={team} />}
        <EmptyState
          title="O projeto da equipe ainda não foi cadastrado"
          description="A liderança cadastra o projeto. Depois disso, as etapas e as entregas aparecem aqui."
          action={<ButtonLink to="/academico/equipe">Ver minha equipe</ButtonLink>}
        />
        <Footer />
      </div>
    );
  }

  return (
    <TeamProjectContent
      dashboard={dashboard.data}
      team={team}
      project={project.data}
      isLeader={isLeader}
      axisLocked={axisLocked}
    />
  );
}

interface TeamProjectContentProps {
  dashboard: StudentDashboard;
  team: Team;
  project: Project;
  isLeader: boolean;
  /** Falta o eixo temático e ele não pode mais ser escolhido. */
  axisLocked: boolean;
}

function TeamProjectContent({
  dashboard,
  team,
  project,
  isLeader,
  axisLocked,
}: TeamProjectContentProps) {
  const deliverables = useProjectDeliverables(project.id);
  const items = deliverables.data ?? [];
  const timeline = dashboard.stages.map((item) => item.stage);
  const active = team.status === 'ACTIVE';
  const graded = gradedStageIds(dashboard.stages);
  const teamLine = `${team.name} · ${describeMembersBadge(team.members.length)}`;

  return (
    <div className={`page-flush ${styles.page}`}>
      {!active && <InactiveTeamAlert team={team} />}

      {axisLocked && (
        <Alert tone="warning" title="Falta escolher o eixo temático.">
          O prazo de escolha terminou e só a coordenação do Desafio X pode definir o eixo. Os textos
          do projeto ainda podem ser editados.
        </Alert>
      )}

      <div className={styles.summaryRow}>
        <ProjectSummaryCard
          project={project}
          memberNames={team.members.map((member) => member.student.name)}
          editHref={isLeader && active ? EDIT_PROJECT_PATH : undefined}
          editLabel={axisLocked ? 'Editar textos' : undefined}
        />
        <ProjectInfoCard
          project={project}
          teamLine={teamLine}
          responsibleLine={describeResponsibles(findLeader(team)?.student.name ?? null, project)}
          contextLine={describeProjectContext(project, team, dashboard.edition)}
          metrics={getProjectMetrics(items, undefined, graded)}
        />
      </div>

      <ProjectDetailFields details={project} />

      {deliverables.isPending ? (
        <Spinner label="Carregando as entregas…" />
      ) : deliverables.isError && !deliverables.data ? (
        <LoadError what="as entregas por etapa" onRetry={() => void deliverables.refetch()} />
      ) : (
        <StageDeliveryList
          items={items}
          gradedStageIds={graded}
          submitHref={active && isLeader ? submitDeliveryPath : undefined}
        />
      )}

      <ProjectHistory projectId={project.id} />

      {timeline.length > 0 && (
        <section className={styles.card} aria-labelledby="edition-timeline-title">
          <h2 id="edition-timeline-title" className={styles.h3}>
            Cronograma da edição
          </h2>
          <div className={styles.timeline}>
            <p className={styles.timelineTitle}>Da inscrição à divulgação dos finalistas</p>
            <div className={styles.timelineBox}>
              <Stepper
                variant="timeline"
                steps={toTimelineSteps(timeline)}
                label="Cronograma da edição"
              />
            </div>
          </div>
        </section>
      )}

      <Footer />
    </div>
  );
}
