import { NoOpenEdition } from '../components/NoOpenEdition';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { needsProfile, needsTerms, useAuth } from '@/features/auth';
import { usePageHeader } from '@/shared/lib/page-header';
import {
  EditionHero,
  HelpResources,
  NEWS,
  NewsList,
  ProjectHighlights,
  StageTimeline,
  useCurrentEdition,
  usePublicProjects,
} from '@/features/public-panel';
import { Alert, Button, EmptyState, Spinner, StageVideos } from '@/shared/ui';
import { LandingPage } from '../landing/LandingPage';
import styles from './PublicHomePage.module.css';

const PROJECTS_ON_HOME = { page_size: 3 } as const;

interface SectionQuery {
  data?: unknown;
  error: unknown;
  isLoading: boolean;
  refetch: () => unknown;
}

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

  if (query.isLoading) {
    return <Spinner label={`Carregando ${label}…`} />;
  }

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
        Verifique sua conexão e tente novamente.
      </Alert>
    );
  }

  return <>{children}</>;
}

const VISITOR_FAQ = { to: '/login', label: 'Entrar para tirar dúvidas' };
const STUDENT_FAQ = { to: '/academico/duvidas', label: 'Perguntas frequentes' };

/**
 * Visitante vê a landing institucional; quem está logado continua com a home dentro do próprio
 * layout. Cadastro ou aceite pendente fica na moldura pública (PublicLayout) e vê a landing.
 */
export function PublicHomePage() {
  const { user } = useAuth();
  return user && !needsProfile(user) && !needsTerms(user) ? (
    <>
      {user.role === 'EXTERNAL_EVALUATOR' && <EvaluatorHomeHeader name={user.name} />}
      <SignedInHome />
    </>
  ) : (
    <LandingPage />
  );
}

function EvaluatorHomeHeader({ name }: { name: string }) {
  const firstName = name.trim().split(/\s+/)[0];
  usePageHeader(firstName ? `Olá, ${firstName}!` : 'Olá!', 'Bem-vindo ao seu painel de avaliação.');
  return null;
}

function SignedInHome() {
  const { user } = useAuth();
  const currentEdition = useCurrentEdition();
  const projects = usePublicProjects(PROJECTS_ON_HOME);

  const noticeUrl = currentEdition.data?.regulation_url ?? null;
  const stages = currentEdition.data?.stages ?? [];
  // Só o aluno tem página de dúvidas; os demais perfis logados não têm para onde ir.
  const faq = !user ? VISITOR_FAQ : user.role === 'STUDENT' ? STUDENT_FAQ : undefined;

  return (
    <div className={`page-flush ${styles.page}`}>
      <SectionState query={currentEdition} label="a edição vigente">
        {currentEdition.data === null && <NoOpenEdition />}
        {currentEdition.data && (
          <EditionHero
            edition={currentEdition.data.edition}
            noticeUrl={noticeUrl}
            currentStage={stages.find((stage) => stage.phase_status === 'OPEN')}
            description="Acompanhe o cronograma e conheça os projetos desta edição."
          />
        )}
      </SectionState>

      {stages.length > 0 && (
        <section className={styles.stages} aria-labelledby="stages-title">
          <h2 id="stages-title" className={styles.sectionTitle}>
            Cronograma da edição
          </h2>
          <StageTimeline stages={stages} />
          {[...stages]
            .sort((a, b) => a.order - b.order)
            .map((stage) => (
              <StageVideos
                key={stage.id}
                title={`Orientações: ${stage.name}`}
                videos={stage.videos}
              />
            ))}
        </section>
      )}

      <section className={styles.projects} aria-labelledby="projects-title">
        <div className={styles.sectionHead}>
          <h2 id="projects-title" className={styles.sectionTitle}>
            Projetos em destaque
          </h2>
          <Link to="/projetos" className={styles.all}>
            Ver todos os projetos <span aria-hidden="true">→</span>
          </Link>
        </div>

        <SectionState query={projects} label="os projetos">
          {projects.data && projects.data.results.length > 0 ? (
            <ProjectHighlights projects={projects.data.results.slice(0, 3)} />
          ) : (
            <EmptyState
              title="Nenhum projeto publicado ainda"
              description="Os projetos aparecerão aqui quando estiverem disponíveis."
            />
          )}
        </SectionState>
      </section>

      <div className={styles.infoRow}>
        <NewsList items={NEWS} />
        <HelpResources rulesUrl={noticeUrl} faq={faq} />
      </div>
    </div>
  );
}
