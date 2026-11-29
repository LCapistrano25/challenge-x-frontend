import { useMemo, useState } from 'react';
import { useAuth } from '@/features/auth';
import { usePageHeader } from '@/shared/lib/page-header';
import {
  Alert,
  Button,
  ButtonLink,
  EmptyState,
  IconCalendar,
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

  const firstName = user?.name.trim().split(/\s+/)[0];
  usePageHeader(
    firstName ? `Olá, ${firstName}!` : 'Olá!',
    'Bem-vindo ao seu painel de acompanhamento.',
  );

  const all = useMemo(() => byPriority(data?.results ?? []), [data]);
  const courses = useMemo(() => coursesOf(all), [all]);
  const summary = useMemo(() => summarize(all), [all]);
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
      <dl className={styles.summary}>
        <div className={`${styles.card} ${styles.total}`}>
          <dt>Projetos nos cursos vinculados</dt>
          <dd>{summary.total}</dd>
        </div>
        <div className={`${styles.card} ${styles.pending}`}>
          <dt>Entregas que faltam avaliar</dt>
          <dd>{summary.pending}</dd>
        </div>
        <div className={`${styles.card} ${styles.done}`}>
          <dt>Entregas avaliadas</dt>
          <dd>{summary.evaluated}</dd>
        </div>
      </dl>

      <div className={styles.progressRow}>
        <div className={styles.progress}>
          <div className={styles.progressLabels}>
            <span>Seu progresso</span>
            <span>
              {summary.evaluated} de {summary.total} avaliados • {summary.progress}%
            </span>
          </div>
          <ProgressBar value={summary.progress} label="Progresso das suas avaliações" size="sm" />
        </div>
      </div>

      <div className={styles.filters} role="search" aria-label="Filtrar projetos">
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
        <TextField
          label="Buscar projeto ou equipe"
          type="search"
          placeholder="Buscar por nome..."
          value={filters.query}
          onChange={(event) => update('query', event.target.value)}
        />
        <Button variant="ghost" disabled={!hasFilters} onClick={() => setFilters(NO_FILTERS)}>
          Limpar filtros
        </Button>
      </div>

      {summary.next && (
        <div className={styles.priority}>
          <IconCalendar size={22} className={styles.priorityIcon} aria-hidden="true" />
          <div className={styles.priorityText}>
            <p>
              {summary.pending === 1
                ? '1 projeto aguarda sua avaliação.'
                : `${summary.pending} projetos aguardam sua avaliação.`}
            </p>
            <p>
              Comece pelo {summary.next.project.title}, da {summary.next.team.name}. Os materiais já
              estão disponíveis.
            </p>
          </div>
          <ButtonLink to={deliveryPath(summary.next)} size="large">
            Avaliar próximo projeto
          </ButtonLink>
        </div>
      )}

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

      <p className={styles.context}>Desafio X / Área docente</p>
    </section>
  );
}
