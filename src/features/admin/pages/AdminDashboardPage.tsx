import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { usePageHeader } from '@/shared/lib/page-header';
import { Alert, Button, ButtonLink, Spinner } from '@/shared/ui';
import { EditionPicker } from '../components/setup/SetupParts';
import { useAdminEdition } from '../hooks/useAdminEdition';
import { useAdminTeams } from '../hooks/useAdminTeams';
import { useEvaluationSetup } from '../hooks/useEvaluationSetup';
import { formatPeriod, todayInput } from '../lib/dates';
import { PHASE_LABEL, buildPhases, heroFromPhases } from '../lib/phases';
import { SITUATION_LABEL, SITUATION_TONE, teamStanding } from '../lib/teams';
import styles from './AdminDashboard.module.css';

// Fora do componente: um elemento novo a cada render faria o cabeçalho atualizar sem parar.
const editionPicker = <EditionPicker preferPublished />;

/**
 * Painel Administrativo (RF20): destaque do momento da edição, números gerais, equipes e o que
 * precisa de atenção. Fonte: edições, etapas e equipes da edição escolhida no cabeçalho.
 */
export function AdminDashboardPage() {
  const { edition, isLoading, isError, refetch } = useAdminEdition({
    preferPublished: true,
  });
  const setup = useEvaluationSetup(edition?.id);
  const teams = useAdminTeams(edition?.id);
  usePageHeader('Painel Administrativo', 'Gestão da edição e acompanhamento geral.', {
    actions: editionPicker,
  });

  const today = todayInput();
  const phases = useMemo(() => buildPhases(setup.stages, today), [setup.stages, today]);

  if (isLoading) return <Spinner label="Carregando o painel…" />;
  if (isError) {
    return (
      <Alert
        tone="danger"
        title="Não foi possível carregar o painel"
        action={
          <Button size="small" variant="secondary" onClick={() => void refetch()}>
            Tentar de novo
          </Button>
        }
      >
        Verifique sua conexão e tente novamente.
      </Alert>
    );
  }
  if (!edition) {
    return (
      <Alert
        tone="info"
        title="Nenhuma edição cadastrada"
        action={
          <ButtonLink to="/admin/edicoes" size="small">
            Criar edição
          </ButtonLink>
        }
      >
        Crie a primeira edição para acompanhar a gestão.
      </Alert>
    );
  }

  const rows = teams.data ?? [];
  const hasTeams = teams.data !== undefined;
  const teamCount = rows.length;
  const academics = rows.reduce((total, team) => total + team.member_count, 0);
  const projectCount = rows.filter((team) => team.project).length;
  const average = teamCount ? (academics / teamCount).toFixed(1).replace('.', ',') : '0';

  const hero =
    phases.length === 0
      ? setup.isLoading
        ? { headline: 'Cronograma', lead: 'Carregando as etapas da edição…' }
        : { headline: 'Sem cronograma', lead: 'Cadastre as etapas para acompanhar os prazos.' }
      : heroFromPhases(phases, today);

  const inFormation = rows.filter((team) => teamStanding(team) === 'UNCHECKED').length;
  const withoutProject = rows.filter((team) => team.status === 'ACTIVE' && !team.project).length;
  const disqualified = rows.filter((team) => team.status === 'DISQUALIFIED').length;
  const attention = [
    inFormation > 0 && {
      title: inFormation === 1 ? '1 equipe em formação' : `${inFormation} equipes em formação`,
      desc: 'Confirme a composição antes do fim da etapa.',
    },
    withoutProject > 0 && {
      title:
        withoutProject === 1 ? '1 equipe sem projeto' : `${withoutProject} equipes sem projeto`,
      desc: 'Projetos ainda não cadastrados.',
    },
    disqualified > 0 && {
      title:
        disqualified === 1
          ? '1 equipe desclassificada'
          : `${disqualified} equipes desclassificadas`,
      desc: 'Revise o histórico da edição.',
    },
  ].filter(Boolean) as { title: string; desc: string }[];

  return (
    <section className={`page-flush ${styles.page}`} aria-label="Painel administrativo">
      {(teams.isError || setup.isError) && (
        <Alert tone="danger" title="Parte dos dados da edição não pôde ser carregada.">
          Recarregue a página para tentar de novo.
        </Alert>
      )}

      <section className={`${styles.card} ${styles.hero}`} aria-label="Acontecendo agora">
        <p className={styles.eyebrow}>Acontecendo agora</p>
        <h2 className={styles.heroTitle}>{hero.headline}</h2>
        <p className={styles.heroLead}>{hero.lead}</p>
        <Link to={`/admin/edicoes/${edition.id}`} className={styles.inlineLink}>
          Gerenciar edição
          <span aria-hidden="true"> →</span>
        </Link>
        {phases.length > 0 && (
          <ol className={styles.timeline}>
            {phases.map((phase) => (
              <li key={phase.stage.id} className={styles.phase} data-state={phase.state}>
                <span className={styles.phaseState}>{PHASE_LABEL[phase.state]}</span>
                <span className={styles.phaseName}>{phase.stage.name}</span>
                <span className={styles.phaseDates}>
                  {formatPeriod(phase.startDay, phase.endDay)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <ul className={styles.stats} aria-label="Resumo da edição">
        <li className={styles.statCard}>
          <span className={styles.statLabel}>Equipes</span>
          <strong className={styles.statValue}>{hasTeams ? teamCount : '—'}</strong>
          <Link to="/admin/equipes" className={styles.inlineLink}>
            Ver todas
            <span aria-hidden="true"> →</span>
          </Link>
        </li>
        <li className={styles.statCard}>
          <span className={styles.statLabel}>Acadêmicos vinculados</span>
          <strong className={styles.statValue}>{hasTeams ? academics : '—'}</strong>
          <span className={styles.statCaption}>
            {hasTeams ? `média de ${average} por equipe` : 'carregando…'}
          </span>
        </li>
        <li className={styles.statCard}>
          <span className={styles.statLabel}>Projetos cadastrados</span>
          <strong className={styles.statValue}>{hasTeams ? projectCount : '—'}</strong>
          <span className={styles.statCaption}>
            {hasTeams ? `para ${teamCount} equipes` : 'carregando…'}
          </span>
        </li>
      </ul>

      <section className={styles.card} aria-label="Equipes e projetos">
        <header className={styles.cardHead}>
          <h3 className={styles.cardTitle}>Equipes e projetos</h3>
          <Link to="/admin/equipes" className={styles.inlineLink}>
            {hasTeams ? `Ver todas as ${teamCount}` : 'Ver todas'}
            <span aria-hidden="true"> →</span>
          </Link>
        </header>
        {!hasTeams ? (
          <p className={styles.cardMeta}>Carregando equipes…</p>
        ) : rows.length === 0 ? (
          <p className={styles.cardMeta}>Nenhuma equipe nesta edição.</p>
        ) : (
          <ul className={styles.teamList}>
            {rows.slice(0, 5).map((team) => (
              <li key={team.id} className={styles.teamRow}>
                <div className={styles.teamInfo}>
                  <span className={styles.teamName}>{team.name}</span>
                  <span className={styles.teamMeta}>{team.project?.title ?? 'Sem projeto'}</span>
                </div>
                <span className={`${styles.tag} ${styles[SITUATION_TONE[teamStanding(team)]]}`}>
                  {SITUATION_LABEL[teamStanding(team)]}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {attention.length > 0 && (
        <section className={styles.card} aria-label="Precisa de atenção">
          <h3 className={styles.cardTitle}>Precisa de atenção</h3>
          <ul className={styles.pendList}>
            {attention.map((item) => (
              <li key={item.title} className={styles.pendRow}>
                <div className={styles.pendInfo}>
                  <span className={styles.pendTitle}>{item.title}</span>
                  <span className={styles.pendDesc}>{item.desc}</span>
                </div>
                <Link
                  to="/admin/equipes"
                  className={styles.inlineLink}
                  aria-label={`Ver: ${item.title}`}
                >
                  Ver
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
