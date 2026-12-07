import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePageHeader } from '@/shared/lib/page-header';
import {
  Alert,
  Button,
  EmptyState,
  IconInfo,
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
} from '@/shared/ui';
import { useAdminEdition } from '../hooks/useAdminEdition';
import { useAdminTeams } from '../hooks/useAdminTeams';
import { SITUATION_LABEL, SITUATION_TONE, teamStanding, type TeamStanding } from '../lib/teams';
import type { AdminTeamListItem } from '../types';
import styles from './AdminTeams.module.css';

const PAGE_SIZE = 6;

const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const SITUATIONS = Object.keys(SITUATION_LABEL) as TeamStanding[];

/**
 * Equipes e Projetos — listagem (Figma: 04 - Administrador › "Equipes e Projetos", RF13).
 * Consulta das equipes da edição com métricas, filtros e acesso ao detalhe de cada equipe.
 */
export function AdminTeamsPage() {
  usePageHeader(
    'Equipes e Projetos',
    'Consulte as inscrições, os projetos e a situação acadêmica das equipes.',
  );

  const { edition, ...editions } = useAdminEdition({ preferPublished: true });
  const { data, isLoading, isError, refetch } = useAdminTeams(edition?.id);
  const [query, setQuery] = useState('');
  const [situation, setSituation] = useState('');
  const [page, setPage] = useState(1);

  const teams = useMemo(() => data ?? [], [data]);
  const filtered = useMemo(() => {
    const term = normalize(query.trim());
    return teams.filter((t) => {
      if (situation && teamStanding(t) !== situation) return false;
      if (!term) return true;
      return normalize(`${t.name} ${t.project?.title ?? ''}`).includes(term);
    });
  }, [teams, query, situation]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const memberTotal = teams.reduce((sum, t) => sum + t.member_count, 0);
  const projectCount = teams.filter((t) => t.project).length;

  function onFilter(setter: (value: string) => void, value: string) {
    setter(value);
    setPage(1);
  }

  if (editions.isLoading || isLoading) return <Spinner label="Carregando as equipes…" />;
  if (!editions.isError && !edition) {
    return (
      <EmptyState
        title="Nenhuma edição cadastrada"
        description="Crie uma edição para ver as equipes."
      />
    );
  }
  if (editions.isError || isError || !data || !edition) {
    return (
      <Alert
        tone="danger"
        title="Não foi possível carregar as equipes"
        action={
          <Button
            size="small"
            variant="secondary"
            onClick={() => void (editions.isError ? editions.refetch() : refetch())}
          >
            Tentar de novo
          </Button>
        }
      >
        Verifique sua conexão e tente novamente.
      </Alert>
    );
  }

  return (
    <section className={`page-flush ${styles.page}`} aria-label="Equipes e projetos">
      <nav className={styles.breadcrumb} aria-label="Trilha de navegação">
        <Link to="/admin">Início</Link>
        <span aria-hidden="true">/</span>
        <span>Equipes e Projetos</span>
      </nav>

      <dl className={styles.metrics}>
        <Metric
          label="Equipes"
          value={teams.length}
          caption={`Edição ${edition.year}/${edition.semester}`}
        />
        <Metric label="Acadêmicos vinculados" value={memberTotal} caption="Integrantes ativos" />
        <Metric label="Projetos" value={projectCount} caption="Equipes com projeto cadastrado" />
      </dl>

      <section className={styles.card} aria-label="Equipes da edição">
        <header className={styles.cardHead}>
          <div>
            <h3 className={styles.cardTitle}>Equipes da edição</h3>
          </div>
        </header>

        <div className={styles.filters} role="search" aria-label="Filtrar equipes">
          <TextField
            label="Buscar"
            type="search"
            placeholder="Buscar equipe ou projeto"
            value={query}
            onChange={(event) => onFilter(setQuery, event.target.value)}
          />
          <Select
            label="Filtrar por situação"
            value={situation}
            onChange={(event) => onFilter(setSituation, event.target.value)}
            options={[
              { value: '', label: 'Todas as situações' },
              ...SITUATIONS.map((s) => ({ value: s, label: SITUATION_LABEL[s] })),
            ]}
          />
        </div>

        {visible.length === 0 ? (
          <EmptyState
            title="Nenhuma equipe encontrada"
            description="Ajuste a busca ou os filtros para ver as equipes da edição."
          />
        ) : (
          <>
            <Table caption="Equipes da edição">
              <TableHead>
                <TableRow>
                  <TableHeader>Equipe</TableHeader>
                  <TableHeader>Projeto</TableHeader>
                  <TableHeader>Integrantes</TableHeader>
                  <TableHeader>Situação</TableHeader>
                  <TableHeader>Ações</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {visible.map((team) => (
                  <TeamRow key={team.id} team={team} />
                ))}
              </TableBody>
            </Table>

            <div className={styles.tableFooter}>
              <span className={styles.count}>
                {(currentPage - 1) * PAGE_SIZE + 1}–{(currentPage - 1) * PAGE_SIZE + visible.length}{' '}
                de {filtered.length} equipes
              </span>
              {pageCount > 1 && (
                <Pagination page={currentPage} pageCount={pageCount} onPageChange={setPage} />
              )}
            </div>
          </>
        )}
      </section>

      <div className={styles.notice}>
        <IconInfo size={20} className={styles.noticeIcon} aria-hidden="true" />
        <div>
          <p className={styles.noticeTitle}>Consulte os detalhes antes de intervir</p>
          <p className={styles.noticeText}>
            O histórico de integrantes, entregas e avaliações permanece disponível mesmo após uma
            desclassificação.
          </p>
        </div>
      </div>
    </section>
  );
}

function Metric({ label, value, caption }: { label: string; value: number; caption: string }) {
  return (
    <div className={styles.metric}>
      <dt>{label}</dt>
      <dd className={styles.metricValue}>{value}</dd>
      <dd className={styles.metricCaption}>{caption}</dd>
    </div>
  );
}

function TeamRow({ team }: { team: AdminTeamListItem }) {
  return (
    <TableRow>
      <TableCell>
        <span className={styles.teamName}>{team.name}</span>
      </TableCell>
      <TableCell>{team.project?.title ?? '—'}</TableCell>
      <TableCell>{team.member_count} integrantes</TableCell>
      <TableCell>
        <span className={`${styles.tag} ${styles[SITUATION_TONE[teamStanding(team)]]}`}>
          {SITUATION_LABEL[teamStanding(team)]}
        </span>
      </TableCell>
      <TableCell>
        <ButtonLink to={`/admin/equipes/${team.id}`} variant="secondary" size="small">
          Ver detalhes
        </ButtonLink>
      </TableCell>
    </TableRow>
  );
}
