import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { usePageHeader } from '@/shared/lib/page-header';
import { Alert, Button, EmptyState, Select, Spinner, TextField } from '@/shared/ui';
import { ProjectCard } from '../components/ProjectCard';
import { editionLabel } from '../lib/edition';
import { useCurrentEdition, useCourses, usePublicProjects } from '../hooks/usePublicPanel';
import styles from './ProjectShowcase.module.css';

// Múltiplo de 3, 2 e 1 colunas: a grade não deixa buraco.
const PAGE_SIZE = 12;

export function ProjectShowcasePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { user } = useAuth();

  const query = searchParams.get('search') ?? '';
  const course = searchParams.get('course_id') ?? '';
  const sdg = searchParams.get('sdg_id') ?? '';
  const page = Math.max(1, Number(searchParams.get('page') ?? 1));

  const { data: courses = [], isLoading: loadingCourses } = useCourses();
  const edition = useCurrentEdition().data;

  const { data, isLoading, isError, isPlaceholderData, refetch } = usePublicProjects(
    {
      search: query || undefined,
      course_id: course ? Number(course) : undefined,
      sdg_id: sdg ? Number(sdg) : undefined,
      page,
      page_size: PAGE_SIZE,
    },
    { keepPrevious: true },
  );

  const projects = data?.results ?? [];
  const total = data?.count ?? 0;
  const pageCount = Math.ceil(total / PAGE_SIZE);
  const sdgs = [...(edition?.sdgs ?? [])].sort((a, b) => a.number - b.number);
  const sdgNumber = sdgs.find((item) => String(item.id) === sdg)?.number;
  const sdgChip = sdgNumber ? `ODS ${sdgNumber}` : 'ODS';
  const courseName = courses.find((item) => String(item.id) === course)?.name ?? course;
  const hasFilters = Boolean(query || course || sdg);
  // Visitante não tem barra superior e a do avaliador não mostra o título da página.
  const showTitle = !user || user.role === 'EXTERNAL_EVALUATOR';
  const subtitle = edition?.edition
    ? `Projetos dos acadêmicos na edição ${editionLabel(edition.edition)}`
    : 'Projetos dos acadêmicos';

  usePageHeader('Vitrine de Projetos', subtitle);

  function updateFilters(updates: Record<string, string>, replace = false) {
    const next = new URLSearchParams(searchParams);

    Object.entries(updates).forEach(([key, value]) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });

    next.set('page', '1');
    setSearchParams(next, { replace });
  }

  function changePage(nextPage: number) {
    const next = new URLSearchParams(searchParams);
    next.set('page', String(nextPage));
    setSearchParams(next);
    window.scrollTo({ top: 0 });
  }

  function clearFilters() {
    setSearchParams({});
  }

  if (isLoading) {
    return (
      <div className={`page-flush ${styles.page}`}>
        <Spinner label="Carregando os projetos..." />
      </div>
    );
  }

  if (isError) {
    return (
      <div className={`page-flush ${styles.page}`}>
        <Alert
          tone="danger"
          title="Não foi possível carregar os projetos"
          action={
            <Button size="small" variant="secondary" onClick={() => void refetch()}>
              Tentar novamente
            </Button>
          }
        >
          Verifique sua conexão e tente novamente.
        </Alert>
      </div>
    );
  }

  return (
    <div className={`page-flush ${styles.page}`}>
      {showTitle && (
        <header>
          <h1 className={styles.title}>Vitrine de Projetos</h1>
          <p className={styles.subtitle}>{subtitle}</p>
        </header>
      )}

      <div className={styles.filters} role="search" aria-label="Filtrar projetos">
        <TextField
          className={styles.search}
          label="Buscar projeto"
          type="search"
          placeholder="Buscar por palavra-chave..."
          value={query}
          // Substitui a entrada do histórico: "voltar" não percorre a busca letra por letra.
          onChange={(event) => updateFilters({ search: event.target.value }, true)}
        />

        <Button
          variant="secondary"
          className={styles.toggle}
          aria-expanded={filtersOpen}
          aria-controls="showcase-filters"
          onClick={() => setFiltersOpen((open) => !open)}
        >
          Filtros
        </Button>

        <div id="showcase-filters" className={styles.more} data-open={filtersOpen || undefined}>
          <Select
            label="Curso"
            value={course}
            disabled={loadingCourses}
            onChange={(event) => updateFilters({ course_id: event.target.value })}
            options={[
              { value: '', label: 'Todos os cursos' },
              ...courses.map((item) => ({
                value: String(item.id),
                label: item.name,
              })),
            ]}
          />

          <Select
            label="ODS"
            value={sdg}
            onChange={(event) => updateFilters({ sdg_id: event.target.value })}
            options={[
              { value: '', label: 'Todas as ODS' },
              ...sdgs.map((item) => ({
                value: String(item.id),
                label: `ODS ${item.number} — ${item.title}`,
              })),
            ]}
          />
        </div>
      </div>

      <div className={styles.results}>
        <h2 className={styles.count} aria-live="polite">
          {`${total} ${total === 1 ? 'projeto' : 'projetos'}`}
        </h2>
        {query && (
          <button
            type="button"
            className={styles.chip}
            aria-label={`Remover busca ${query}`}
            onClick={() => updateFilters({ search: '' })}
          >
            Busca: {query} ×
          </button>
        )}
        {course && (
          <button
            type="button"
            className={styles.chip}
            aria-label={`Remover filtro de curso ${courseName}`}
            onClick={() => updateFilters({ course_id: '' })}
          >
            Curso: {courseName} ×
          </button>
        )}
        {sdg && (
          <button
            type="button"
            className={styles.chip}
            aria-label={`Remover filtro ${sdgChip}`}
            onClick={() => updateFilters({ sdg_id: '' })}
          >
            {sdgChip} ×
          </button>
        )}
        {/* Sem resultado, o botão de limpar já aparece no estado vazio. */}
        {hasFilters && projects.length > 0 && (
          <Button variant="ghost" onClick={clearFilters}>
            Limpar filtros
          </Button>
        )}
      </div>

      {projects.length > 0 ? (
        <>
          <ul className={styles.grid} aria-busy={isPlaceholderData}>
            {projects.map((project) => (
              <li key={project.id}>
                <ProjectCard
                  project={project}
                  href={`/projetos/${project.id}?${searchParams.toString()}`}
                />
              </li>
            ))}
          </ul>

          {pageCount > 1 && (
            <nav className={styles.pagination} aria-label="Paginação dos projetos">
              <Button variant="secondary" disabled={page <= 1} onClick={() => changePage(page - 1)}>
                Anterior
              </Button>
              <span>
                Página {page} de {pageCount}
              </span>
              <Button
                variant="secondary"
                disabled={page >= pageCount}
                onClick={() => changePage(page + 1)}
              >
                Próxima
              </Button>
            </nav>
          )}
        </>
      ) : (
        <EmptyState
          title="Nenhum projeto encontrado"
          description="Ajuste a busca ou limpe os filtros para ver os projetos."
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={clearFilters}>
                Limpar filtros
              </Button>
            ) : undefined
          }
        />
      )}
    </div>
  );
}
