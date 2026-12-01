import { useAuth } from '@/features/auth';
import { usePageHeader } from '@/shared/lib/page-header';
import { Alert, Badge, Button, ButtonLink, Select, Spinner } from '@/shared/ui';
import { selectAdminEdition, useAdminEdition } from '../hooks/useAdminEdition';
import { useAdminTeams } from '../hooks/useAdminTeams';
import { useEvaluationSetup } from '../hooks/useEvaluationSetup';
import { formatDay, toDateInput } from '../lib/dates';
import { editionLabel } from '../lib/editions';
import { SITUATION_LABEL, teamStanding } from '../lib/teams';
import styles from './AdminDashboard.module.css';

const day = (iso: string) => formatDay(toDateInput(iso));

/**
 * Painel Administrativo (RF20), montado com as rotas do contrato: edições, etapas e equipes da
 * edição escolhida. O contrato não tem uma rota de visão geral.
 */
export function AdminDashboardPage() {
  const { user } = useAuth();
  const {
    edition: fallback,
    selectedId,
    editions,
    isLoading,
    isError,
    refetch,
  } = useAdminEdition();
  // Sem escolha do usuário, o painel acompanha a edição em andamento, não a em configuração.
  const edition =
    (selectedId === null && editions.find((item) => item.status === 'PUBLISHED')) || fallback;
  const setup = useEvaluationSetup(edition?.id);
  const teams = useAdminTeams({ edition_id: edition?.id, page_size: 100 });
  usePageHeader('Painel Administrativo', 'Gestão da edição e acompanhamento geral.');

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

  // Sem filtro de edição até ela chegar, a lista poderia misturar edições.
  const rows = teams.data?.results ?? [];
  const firstName = user?.name.trim().split(/\s+/)[0] ?? 'Administrador';
  const metrics = [
    { label: 'Equipes', value: teams.data?.count },
    {
      label: 'Acadêmicos vinculados',
      value: teams.data && rows.reduce((n, t) => n + t.member_count, 0),
    },
    { label: 'Projetos', value: teams.data && rows.filter((t) => t.project).length },
    { label: 'Etapas', value: setup.isLoading ? undefined : setup.stages.length },
  ];

  return (
    <section className={`page-flush ${styles.page}`} aria-label="Painel administrativo">
      <header className={styles.top}>
        <div className={styles.greeting}>
          <h2 className={styles.hello}>Olá, {firstName}!</h2>
          <p className={styles.helloSub}>Acompanhe a gestão da edição em um só lugar.</p>
        </div>
        <div className={styles.editionControls}>
          <Select
            label="Edição atual"
            value={String(edition.id)}
            onChange={(event) => selectAdminEdition(Number(event.target.value))}
            options={editions.map((item) => ({
              value: String(item.id),
              label: editionLabel(item, editions),
            }))}
          />
        </div>
      </header>

      {(teams.isError || setup.isError) && (
        <Alert tone="danger" title="Parte dos dados da edição não pôde ser carregada.">
          Recarregue a página para tentar de novo.
        </Alert>
      )}

      <dl className={styles.metrics}>
        {metrics.map((metric) => (
          <div key={metric.label} className={styles.metric}>
            <div className={styles.metricHead}>
              <dt>{metric.label}</dt>
            </div>
            <dd className={styles.metricValue}>{metric.value ?? '—'}</dd>
          </div>
        ))}
      </dl>

      <section className={styles.card} aria-label="Gestão da edição">
        <header className={styles.cardHead}>
          <h3 className={styles.cardTitle}>Cronograma da edição</h3>
          <ButtonLink to={`/admin/edicoes/${edition.id}`} variant="ghost" size="small">
            Gerenciar edição
          </ButtonLink>
        </header>
        {setup.stages.length === 0 ? (
          <p className={styles.cardMeta}>Nenhuma etapa cadastrada.</p>
        ) : (
          <ul className={styles.teamList}>
            {setup.stages.map((stage) => (
              <li key={stage.id} className={styles.teamRow}>
                <div className={styles.teamInfo}>
                  <span className={styles.teamName}>{stage.name}</span>
                  <span className={styles.teamMeta}>
                    {day(stage.starts_at)} a {day(stage.ends_at)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={styles.card} aria-label="Equipes e projetos">
        <header className={styles.cardHead}>
          <h3 className={styles.cardTitle}>Equipes e projetos</h3>
          <ButtonLink to="/admin/equipes" variant="ghost" size="small">
            Ver todas
          </ButtonLink>
        </header>
        <ul className={styles.teamList}>
          {rows.slice(0, 5).map((team) => (
            <li key={team.id} className={styles.teamRow}>
              <div className={styles.teamInfo}>
                <span className={styles.teamName}>{team.name}</span>
                <span className={styles.teamMeta}>{team.project?.title ?? 'Sem projeto'}</span>
              </div>
              <Badge tone="neutral">{SITUATION_LABEL[teamStanding(team)]}</Badge>
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}
