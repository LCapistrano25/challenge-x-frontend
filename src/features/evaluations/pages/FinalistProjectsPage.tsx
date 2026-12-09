import { useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { useCourses } from '@/features/public-panel';
import { usePageHeader } from '@/shared/lib/page-header';
import { useIsMobile } from '@/shared/lib/use-is-mobile';
import {
  Badge,
  EmptyState,
  Pagination,
  Select,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TextField,
  ButtonLink,
  CourseLabel,
} from '@/shared/ui';
import { FinalQueryError } from '../components/FinalQueryError';
import { useFinalists } from '../hooks/useFinalEvaluation';
import { FINALIST_STATUS, evaluatePath, finalistPath } from '../lib/final-evaluation';
import type { FinalEvaluationStatus } from '../types';
import styles from '../components/FinalEvaluation.module.css';

const PAGE_SIZE = 20;

const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Painel de projetos finalistas do avaliador externo (task #17, RF42, Figma: 06 - Avaliador ›
 * "Projetos finalistas"). Sem notas internas das etapas anteriores. Curso filtra na API; busca e
 * status filtram a página carregada.
 * Fonte: GET /api/evaluator/finalists (PROPOSTO, P-29; 409 sem formulário).
 */
export function FinalistProjectsPage() {
  usePageHeader(
    'Projetos finalistas',
    'Consulte apenas os projetos atribuídos a você na etapa final.',
  );
  const [page, setPage] = useState(1);
  const [courseId, setCourseId] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'' | FinalEvaluationStatus>('');
  const courses = useCourses();
  const isMobile = useIsMobile();
  const finalists = useFinalists({
    page,
    page_size: PAGE_SIZE,
    course_id: courseId ? Number(courseId) : undefined,
  });

  if (finalists.isPending) return <Spinner label="Carregando os projetos finalistas..." />;

  if (!finalists.data) {
    return (
      <FinalQueryError
        error={finalists.error}
        what="os projetos finalistas"
        onRetry={() => void finalists.refetch()}
      />
    );
  }

  const all = finalists.data.results;
  if (all.length === 0 && !courseId) {
    return (
      <EmptyState
        title="Nenhum projeto finalista"
        description="Os projetos finalistas da sua abrangência aparecerão aqui quando forem definidos."
      />
    );
  }

  const term = normalize(search.trim());
  // Pendentes primeiro, como no protótipo.
  const rows = all
    .filter(
      (row) =>
        (!status || row.my_evaluation_status === status) &&
        (!term || normalize(`${row.project.title} ${row.team.name}`).includes(term)),
    )
    .sort((a, b) =>
      a.my_evaluation_status === b.my_evaluation_status
        ? 0
        : a.my_evaluation_status === 'PENDING'
          ? -1
          : 1,
    );
  const sent = all.filter((row) => row.my_evaluation_status === 'EVALUATED').length;
  const edition = all[0]?.project.edition;

  return (
    <div className={`page-flush ${styles.page}`}>
      {edition && (
        <p className={styles.eyebrow}>
          Avaliador externo · Edição {edition.year}.{edition.semester}
        </p>
      )}

      <section className={styles.card} aria-label="Filtrar projetos">
        <div className={styles.filters}>
          <TextField
            label="Buscar projeto ou equipe"
            type="search"
            placeholder="Buscar por nome..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Select
            label="Curso"
            options={[
              { value: '', label: 'Todos os cursos' },
              ...(courses.data ?? []).map((c) => ({ value: String(c.id), label: c.name })),
            ]}
            value={courseId}
            onChange={(event) => {
              setCourseId(event.target.value);
              setPage(1);
            }}
          />
          <Select
            label="Status da avaliação"
            options={[
              { value: '', label: 'Todos os status' },
              { value: 'PENDING', label: 'Pendente' },
              { value: 'EVALUATED', label: 'Enviada' },
            ]}
            value={status}
            onChange={(event: ChangeEvent<HTMLSelectElement>) =>
              setStatus(event.target.value as '' | FinalEvaluationStatus)
            }
          />
        </div>
        <ul className={styles.counters} aria-label="Resumo">
          <li className={`${styles.counter} ${styles.counterTotal}`}>{all.length} atribuídos</li>
          <li className={`${styles.counter} ${styles.counterPending}`}>
            {all.length - sent} pendentes
          </li>
          <li className={`${styles.counter} ${styles.counterDone}`}>{sent} enviadas</li>
        </ul>
      </section>

      <section className={styles.card} aria-labelledby="assigned-title">
        <h2 id="assigned-title" className={styles.title}>
          Projetos atribuídos à sua banca
        </h2>
        {rows.length === 0 ? (
          <EmptyState
            title="Nenhum projeto encontrado"
            description="Tente outro termo de busca ou outro filtro."
          />
        ) : isMobile ? (
          <ul className={styles.rowList} aria-label="Projetos finalistas">
            {rows.map(({ project, team, my_evaluation_status: rowStatus }) => (
              <li key={project.id} className={styles.rowCard}>
                <div className={styles.rowHead}>
                  <p className={styles.rowTitle}>
                    <Link to={finalistPath(project.id)}>{project.title}</Link>
                  </p>
                  <p className={styles.rowTeam}>{team.name}</p>
                </div>
                <dl className={styles.rowMeta}>
                  <div className={styles.rowField}>
                    <dt>Curso / ODS</dt>
                    <dd className={styles.cellLine}>
                      <CourseLabel name={project.course.name} />
                      <span>
                        ODS {project.sdg.number} · {project.sdg.title}
                      </span>
                    </dd>
                  </div>
                  <div className={styles.rowField}>
                    <dt>Status</dt>
                    <dd>
                      <Badge tone={FINALIST_STATUS[rowStatus].tone}>
                        {FINALIST_STATUS[rowStatus].label}
                      </Badge>
                    </dd>
                  </div>
                </dl>
                <ButtonLink
                  to={evaluatePath(project.id)}
                  size="small"
                  variant={rowStatus === 'EVALUATED' ? 'secondary' : 'primary'}
                  className={styles.rowAction}
                  aria-label={`${rowStatus === 'EVALUATED' ? 'Ver avaliação' : 'Avaliar'}: ${project.title}`}
                >
                  {rowStatus === 'EVALUATED' ? 'Ver avaliação' : 'Avaliar'}
                </ButtonLink>
              </li>
            ))}
          </ul>
        ) : (
          <Table caption="Projetos finalistas">
            <TableHead>
              <TableRow>
                <TableHeader>Projeto / equipe</TableHeader>
                <TableHeader>Curso / ODS</TableHeader>
                <TableHeader>Status</TableHeader>
                <TableHeader>Ação</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map(({ project, team, my_evaluation_status: rowStatus }) => (
                <TableRow key={project.id}>
                  <TableCell>
                    <div className={styles.cellLine}>
                      <Link to={finalistPath(project.id)}>{project.title}</Link>
                      <span>{team.name}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className={styles.cellLine}>
                      <CourseLabel name={project.course.name} />
                      <span>
                        ODS {project.sdg.number} · {project.sdg.title}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge tone={FINALIST_STATUS[rowStatus].tone}>
                      {FINALIST_STATUS[rowStatus].label}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <ButtonLink
                      to={evaluatePath(project.id)}
                      size="small"
                      variant={rowStatus === 'EVALUATED' ? 'secondary' : 'primary'}
                      aria-label={`${rowStatus === 'EVALUATED' ? 'Ver avaliação' : 'Avaliar'}: ${project.title}`}
                    >
                      {rowStatus === 'EVALUATED' ? 'Ver avaliação' : 'Avaliar'}
                    </ButtonLink>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <p className={styles.muted}>
          Exibindo {rows.length} de {finalists.data.count} projetos · Não avaliados primeiro
        </p>
      </section>

      <Pagination
        page={page}
        pageCount={Math.ceil(finalists.data.count / PAGE_SIZE)}
        onPageChange={setPage}
      />
    </div>
  );
}
