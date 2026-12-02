import { useMemo, useState } from 'react';
import { useAuth } from '@/features/auth';
import { usePageHeader } from '@/shared/lib/page-header';
import {
  Alert,
  Button,
  ButtonLink,
  EmptyState,
  ProgressBar,
  Select,
  Spinner,
  TextField,
} from '@/shared/ui';
import {
  DeliveriesTable,
  STATUS_LABEL,
  byPriority,
  coursesOf,
  deliveryPath,
  filterDeliveries,
  summarize,
  useTeacherProjects,
  type DeliveryFilters,
} from '@/features/deliveries';
import styles from './TeacherHomePage.module.css';

const NO_FILTERS: DeliveryFilters = { course: '', status: '', query: '' };

/** Painel inicial do professor: acompanhamento das entregas dos cursos vinculados. */
export function TeacherHomePage() {
  const { user } = useAuth();
  const { data, isLoading, isError, refetch } = useTeacherProjects();
  const [filters, setFilters] = useState<DeliveryFilters>(NO_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const firstName = user?.name.trim().split(/\s+/)[0];
  usePageHeader(
    firstName ? `Olá, ${firstName}!` : 'Olá!',
    'Bem-vindo ao seu painel de acompanhamento.',
  );

  const all = useMemo(() => byPriority(data?.results ?? []), [data]);
  const courses = useMemo(() => coursesOf(all), [all]);
  const summary = summarize(all);
  const visible = useMemo(() => filterDeliveries(all, filters), [all, filters]);

  if (isLoading) return <Spinner label="Carregando o painel…" />;
  if (isError || !data) {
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

  const hasFilters = filters.course !== '' || filters.status !== '' || filters.query !== '';
  const update = (key: keyof DeliveryFilters, value: string) =>
    setFilters((current) => ({ ...current, [key]: value }));

  return (
    <section className={`page-flush ${styles.page}`} aria-label="Acompanhamento das entregas">
      <div className={`${styles.card} ${styles.summary}`}>
        <div className={styles.priority}>
          {summary.next ? (
            <>
              <p className={styles.headline}>
                {summary.pending === 1
                  ? '1 entrega aguarda sua avaliação.'
                  : `${summary.pending} entregas aguardam sua avaliação.`}
              </p>
              <p className={styles.muted}>
                Comece pelo {summary.next.project.title}, da {summary.next.team.name}. Os materiais
                já estão disponíveis.
              </p>
              <ButtonLink to={deliveryPath(summary.next)} size="large">
                Avaliar próximo projeto
              </ButtonLink>
            </>
          ) : (
            <p className={styles.headline}>Nenhuma entrega aguardando sua avaliação.</p>
          )}
        </div>
        <div className={styles.numbers}>
          <dl className={styles.stats}>
            <div>
              <dt>{summary.projects === 1 ? 'projeto' : 'projetos'}</dt>
              <dd>{summary.projects}</dd>
            </div>
            <div>
              <dt>para avaliar</dt>
              <dd>{summary.pending}</dd>
            </div>
          </dl>
          <span className={styles.muted}>
            {summary.evaluated} de {summary.evaluable} entregas avaliadas
          </span>
          <ProgressBar value={summary.progress} label="Progresso das suas avaliações" size="sm" />
        </div>
      </div>

      <div
        className={`${styles.card} ${styles.filters}`}
        role="search"
        aria-label="Filtrar projetos"
      >
        <TextField
          className={styles.search}
          label="Buscar projeto ou equipe"
          type="search"
          placeholder="Buscar por nome..."
          value={filters.query}
          onChange={(event) => update('query', event.target.value)}
        />
        <Button
          variant="secondary"
          className={styles.toggle}
          aria-expanded={filtersOpen}
          aria-controls="teacher-filters"
          onClick={() => setFiltersOpen((open) => !open)}
        >
          Filtros
        </Button>
        <div id="teacher-filters" className={styles.more} data-open={filtersOpen || undefined}>
          <Select
            label="Curso vinculado"
            value={filters.course}
            onChange={(event) => update('course', event.target.value)}
            options={[
              { value: '', label: `Todos os cursos (${courses.length})` },
              ...courses.map((course) => ({ value: String(course.id), label: course.name })),
            ]}
          />
          <Select
            label="Status da entrega"
            value={filters.status}
            onChange={(event) => update('status', event.target.value)}
            options={[
              { value: '', label: 'Todos os status' },
              ...Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label })),
            ]}
          />
        </div>
        {hasFilters && (
          <Button variant="ghost" onClick={() => setFilters(NO_FILTERS)}>
            Limpar filtros
          </Button>
        )}
      </div>

      {summary.total === 0 ? (
        <EmptyState
          title="Nenhum projeto nos seus cursos"
          description="Os projetos aparecem aqui quando as equipes dos cursos vinculados se inscreverem na edição publicada."
        />
      ) : visible.length > 0 ? (
        <DeliveriesTable deliveries={visible} total={summary.total} />
      ) : (
        <EmptyState
          title="Nenhum projeto encontrado"
          description="Ajuste os filtros ou limpe a busca para ver todas as entregas."
          action={
            <Button variant="secondary" onClick={() => setFilters(NO_FILTERS)}>
              Limpar filtros
            </Button>
          }
        />
      )}
    </section>
  );
}
