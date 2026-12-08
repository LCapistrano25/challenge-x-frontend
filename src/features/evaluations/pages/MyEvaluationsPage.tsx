import { useEffect, useState } from 'react';
import { usePageHeader } from '@/shared/lib/page-header';
import {
  Alert,
  Badge,
  ButtonLink,
  EmptyState,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TextField,
} from '@/shared/ui';
import { FinalQueryError } from '../components/FinalQueryError';
import { useFinalists } from '../hooks/useFinalEvaluation';
import { FINALIST_STATUS, evaluatePath } from '../lib/final-evaluation';
import styles from '../components/FinalEvaluation.module.css';
import m from './MyEvaluationsPage.module.css';

// shortcut: o contrato não tem "minhas avaliações"; usa a 1ª página (100) dos finalistas.
// Paginar se a abrangência de um avaliador passar de 100 projetos.
const ALL = { page_size: 100 } as const;

const MOBILE_QUERY = '(max-width: 40rem)';

/**
 * Observa o viewport para alternar entre a tabela (telas maiores) e os cards (celular).
 * Em ambientes sem matchMedia (ex.: jsdom nos testes) assume desktop, mantendo a tabela.
 */
function useIsMobile() {
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.(MOBILE_QUERY).matches === true,
  );

  useEffect(() => {
    const mql = window.matchMedia?.(MOBILE_QUERY);
    if (!mql) return;
    const onChange = () => setIsMobile(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  return isMobile;
}

/**
 * Minhas avaliações (task #19, Figma: 06 - Avaliador › "Minhas avaliações"): histórico das
 * avaliações finais enviadas pelo avaliador externo e contagem das pendentes.
 * Fonte: GET /api/evaluator/finalists (my_evaluation_status).
 */
export function MyEvaluationsPage() {
  usePageHeader(
    'Minhas avaliações',
    'Histórico individual de notas e pareceres enviados. Consulte os detalhes de cada avaliação.',
  );
  const finalists = useFinalists(ALL);
  const [search, setSearch] = useState('');
  const isMobile = useIsMobile();

  if (finalists.isPending) return <Spinner label="Carregando suas avaliações..." />;

  if (!finalists.data) {
    return (
      <FinalQueryError
        error={finalists.error}
        what="suas avaliações"
        onRetry={() => void finalists.refetch()}
      />
    );
  }

  const rows = finalists.data.results;
  const sent = rows.filter((row) => row.my_evaluation_status === 'EVALUATED');
  const term = search.trim().toLowerCase();
  const shown = sent.filter(
    (row) => !term || `${row.project.title} ${row.team.name}`.toLowerCase().includes(term),
  );
  const edition = rows[0]?.project.edition;

  if (rows.length === 0) {
    return (
      <EmptyState
        title="Nenhum projeto para avaliar"
        description="Os projetos finalistas da sua abrangência aparecerão aqui quando forem definidos."
      />
    );
  }

  return (
    <div className={`page-flush ${styles.page} ${m.page}`}>
      {edition && (
        <p className={styles.eyebrow}>
          Avaliador externo · Edição {edition.year}.{edition.semester}
        </p>
      )}
      <Alert tone="info" title="Avaliações enviadas são somente leitura">
        Este histórico reúne seus registros publicados. Não é possível alterar notas ou comentários
        após o envio.
      </Alert>

      <ul className={`${styles.statsRow} ${m.summaryList}`} aria-label="Resumo das avaliações">
        <li className={`${styles.card} ${m.summaryCard}`}>
          <strong className={styles.title}>
            {sent.length === 1 ? '1 avaliação enviada' : `${sent.length} avaliações enviadas`}
          </strong>
          <span className={styles.muted}>Etapa final</span>
        </li>
        <li className={`${styles.card} ${m.summaryCard}`}>
          <strong className={styles.title}>
            {rows.length - sent.length === 1
              ? '1 projeto pendente'
              : `${rows.length - sent.length} projetos pendentes`}
          </strong>
          <span className={styles.muted}>
            Continue a avaliação dos demais projetos na listagem de finalistas.
          </span>
        </li>
      </ul>

      <section className={styles.card} aria-labelledby="sent-title">
        <h2 id="sent-title" className={styles.title}>
          Avaliações enviadas
        </h2>
        {sent.length === 0 ? (
          <EmptyState
            title="Nenhuma avaliação enviada ainda"
            description="Quando você enviar uma avaliação, ela aparecerá aqui para consulta."
          />
        ) : (
          <>
            <TextField
              label="Buscar avaliação"
              type="search"
              placeholder="Projeto ou equipe..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {shown.length === 0 ? (
              <p className={styles.muted}>Nenhuma avaliação encontrada para a busca.</p>
            ) : isMobile ? (
              <ul className={m.cardList} aria-label="Avaliações enviadas">
                {shown.map(({ project, team, my_evaluation_status: status }) => (
                  <li key={project.id} className={m.card}>
                    <div className={m.cardHead}>
                      <p className={m.cardTitle}>{project.title}</p>
                      <p className={m.cardTeam}>{team.name}</p>
                    </div>
                    <dl className={m.cardMeta}>
                      <div className={m.metaItem}>
                        <dt>Etapa</dt>
                        <dd>
                          Final · {project.edition.year}.{project.edition.semester}
                        </dd>
                      </div>
                      <div className={m.metaItem}>
                        <dt>Status</dt>
                        <dd>
                          <Badge tone={FINALIST_STATUS[status].tone}>
                            {FINALIST_STATUS[status].label}
                          </Badge>
                        </dd>
                      </div>
                    </dl>
                    <ButtonLink
                      to={evaluatePath(project.id)}
                      variant="secondary"
                      size="small"
                      className={m.cardAction}
                      aria-label={`Ver avaliação: ${project.title}`}
                    >
                      Ver avaliação
                    </ButtonLink>
                  </li>
                ))}
              </ul>
            ) : (
              <Table caption="Avaliações enviadas">
                <TableHead>
                  <TableRow>
                    <TableHeader>Projeto / equipe</TableHeader>
                    <TableHeader>Etapa</TableHeader>
                    <TableHeader>Status</TableHeader>
                    <TableHeader>
                      <span className="sr-only">Ação</span>
                    </TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {shown.map(({ project, team, my_evaluation_status: status }) => (
                    <TableRow key={project.id}>
                      <TableCell>
                        <div className={styles.cellLine}>
                          {project.title}
                          <span>{team.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        Final · {project.edition.year}.{project.edition.semester}
                      </TableCell>
                      <TableCell>
                        <Badge tone={FINALIST_STATUS[status].tone}>
                          {FINALIST_STATUS[status].label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <ButtonLink
                          to={evaluatePath(project.id)}
                          variant="secondary"
                          size="small"
                          aria-label={`Ver avaliação: ${project.title}`}
                        >
                          Ver avaliação
                        </ButtonLink>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </>
        )}
      </section>

      <ButtonLink to="/avaliador" variant="secondary" className={`${styles.back} ${m.back}`}>
        Ir aos projetos finalistas
      </ButtonLink>
    </div>
  );
}
