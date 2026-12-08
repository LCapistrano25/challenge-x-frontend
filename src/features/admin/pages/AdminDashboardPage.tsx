import { useEffect, useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { usePageHeader } from '@/shared/lib/page-header';
import { Alert, Button, ButtonLink, Spinner } from '@/shared/ui';
import { EditionPicker } from '../components/setup/SetupParts';
import { fetchEditionStages } from '../api/evaluation-setup.api';
import { selectAdminEdition, useAdminEdition } from '../hooks/useAdminEdition';
import { useAdminTeams } from '../hooks/useAdminTeams';
import { setupKeys, useEvaluationSetup } from '../hooks/useEvaluationSetup';
import { sortStages } from '../lib/stages';
import { formatDay, formatPeriod, toDateInput, todayInput } from '../lib/dates';
import { SITUATION_LABEL, SITUATION_TONE, teamStanding, type SituationTone } from '../lib/teams';
import type { Stage } from '../types';
import styles from './AdminDashboard.module.css';

/** Rótulo e cor da situação, com reserva para valores fora do conjunto conhecido. */
function situationView(standing: string): { label: string; tone: SituationTone } {
  const label = (SITUATION_LABEL as Record<string, string | undefined>)[standing];
  const tone = (SITUATION_TONE as Record<string, SituationTone | undefined>)[standing];
  return { label: label ?? 'Regular', tone: tone ?? 'success' };
}

// Fora do componente: um elemento novo a cada render faria o cabeçalho atualizar sem parar.
const editionPicker = <EditionPicker preferPublished />;

type PhaseState = 'done' | 'current' | 'next' | 'later';

const PHASE_LABEL: Record<PhaseState, string> = {
  done: 'Concluída',
  current: 'Em andamento',
  next: 'A seguir',
  later: 'Depois',
};

interface Phase {
  stage: Stage;
  startDay: string;
  endDay: string;
  state: PhaseState;
}

/** Dias inteiros entre dois dias (AAAA-MM-DD): fim − início. */
function daysBetween(fromDay: string, toDay: string): number {
  const from = Date.parse(`${fromDay}T00:00:00Z`);
  const to = Date.parse(`${toDay}T00:00:00Z`);
  if (Number.isNaN(from) || Number.isNaN(to)) return 0;
  return Math.round((to - from) / 86_400_000);
}

/** "A, B e C" para uma lista de nomes. */
function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

/** Classifica cada etapa pelo dia de hoje; a 1ª futura vira "A seguir", as demais "Depois". */
function buildPhases(stages: Stage[], today: string): Phase[] {
  const phases: Phase[] = stages.map((stage) => {
    const startDay = toDateInput(stage.starts_at);
    const endDay = toDateInput(stage.ends_at);
    let state: PhaseState;
    if (endDay && endDay < today) state = 'done';
    else if (startDay && startDay <= today) state = 'current';
    else state = 'later';
    return { stage, startDay, endDay, state };
  });
  const firstUpcoming = phases.find((phase) => phase.state === 'later');
  if (firstUpcoming) firstUpcoming.state = 'next';
  return phases;
}

/** Título e frase do destaque "Acontecendo agora", a partir das etapas e do dia de hoje. */
function heroFromPhases(phases: Phase[], today: string): { headline: string; lead: string } {
  const current = phases.filter((phase) => phase.state === 'current' && phase.endDay);
  if (current.length > 0) {
    const nextEnd = [...current].map((phase) => phase.endDay).sort()[0]!;
    const ending = current.filter((phase) => phase.endDay === nextEnd).map((p) => p.stage.name);
    const remaining = daysBetween(today, nextEnd);
    const headline =
      remaining <= 0 ? 'Último dia' : remaining === 1 ? 'Falta 1 dia' : `Faltam ${remaining} dias`;
    const verb = ending.length > 1 ? 'terminam' : 'termina';
    return { headline, lead: `${listNames(ending)} ${verb} em ${formatDay(nextEnd)}.` };
  }
  const next = phases.find((phase) => phase.state === 'next');
  if (next && next.startDay) {
    const remaining = daysBetween(today, next.startDay);
    const headline =
      remaining <= 0 ? 'Começa hoje' : remaining === 1 ? 'Falta 1 dia' : `Faltam ${remaining} dias`;
    return { headline, lead: `${next.stage.name} começa em ${formatDay(next.startDay)}.` };
  }
  return { headline: 'Momento final', lead: 'Todas as etapas do cronograma foram concluídas.' };
}

/**
 * Painel Administrativo (RF20): destaque do momento da edição, números gerais, equipes e o que
 * precisa de atenção. Fonte: edições, etapas e equipes da edição escolhida no cabeçalho.
 */
export function AdminDashboardPage() {
  const { edition, editions, selectedId, isLoading, isError, refetch } = useAdminEdition({
    preferPublished: true,
  });
  const setup = useEvaluationSetup(edition?.id);
  const teams = useAdminTeams(edition?.id);
  usePageHeader('Painel Administrativo', 'Gestão da edição e acompanhamento geral.', {
    actions: editionPicker,
  });

  const today = todayInput();
  const phases = useMemo(() => buildPhases(setup.stages, today), [setup.stages, today]);

  // Enquanto o usuário não escolhe uma edição, o painel abre na que está acontecendo:
  // a que está em andamento pelo cronograma; senão, a próxima a começar.
  const stageQueries = useQueries({
    queries: editions.map((item) => ({
      queryKey: setupKeys.stages(item.id),
      queryFn: () => fetchEditionStages(item.id),
      select: sortStages,
    })),
  });
  const activeEditionId = useMemo(() => {
    if (editions.length === 0 || stageQueries.some((query) => query.isPending)) return null;
    const live: { id: number; year: number; semester: number }[] = [];
    const upcoming: { id: number; start: string }[] = [];
    editions.forEach((item, index) => {
      const stages = stageQueries[index]?.data ?? [];
      const starts = stages
        .map((stage) => toDateInput(stage.starts_at))
        .filter(Boolean)
        .sort();
      const ends = stages
        .map((stage) => toDateInput(stage.ends_at))
        .filter(Boolean)
        .sort();
      if (starts.length === 0 || ends.length === 0) return;
      const first = starts[0]!;
      const last = ends[ends.length - 1]!;
      if (first <= today && today <= last) {
        live.push({ id: item.id, year: item.year, semester: item.semester });
      } else if (first > today) {
        upcoming.push({ id: item.id, start: first });
      }
    });
    if (live.length > 0) {
      live.sort((a, b) => b.year - a.year || b.semester - a.semester);
      return live[0]!.id;
    }
    if (upcoming.length > 0) {
      upcoming.sort((a, b) => a.start.localeCompare(b.start));
      return upcoming[0]!.id;
    }
    return null;
  }, [editions, stageQueries, today]);

  useEffect(() => {
    if (selectedId === null && activeEditionId !== null && activeEditionId !== edition?.id) {
      selectAdminEdition(activeEditionId);
    }
  }, [selectedId, activeEditionId, edition?.id]);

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
            {rows.slice(0, 5).map((team) => {
              const situation = situationView(teamStanding(team));
              return (
                <li key={team.id} className={styles.teamRow}>
                  <div className={styles.teamInfo}>
                    <span className={styles.teamName}>{team.name}</span>
                    <span className={styles.teamMeta}>{team.project?.title ?? 'Sem projeto'}</span>
                  </div>
                  <span className={`${styles.tag} ${styles[situation.tone]}`}>
                    {situation.label}
                  </span>
                </li>
              );
            })}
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
