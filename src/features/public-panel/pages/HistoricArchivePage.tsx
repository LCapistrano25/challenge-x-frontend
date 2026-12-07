import { useMemo, useState, type ReactNode } from 'react';
import { useQueries, type UseQueryResult } from '@tanstack/react-query';
import { usePageHeader } from '@/shared/lib/page-header';
import { Alert, Badge, Button, EmptyState, Select, Spinner, TextField } from '@/shared/ui';
import { ProjectCard } from '../components/ProjectCard';
import { ChampionCard, RunnerUpCard } from '../components/PodiumShowcase';
import { fetchEditionWinners } from '../api/public.api';
import { editionLabel } from '../lib/edition';
import {
  publicKeys,
  useClosedEditions,
  useCurrentEdition,
  usePublicProjects,
} from '../hooks/usePublicPanel';
import type { EditionSummary } from '@/shared/types/api';
import type { Winner } from '../types';
import { PublicPageHero } from '../landing/PublicPageHero';
import { projectCardLayout } from '../components/project-card-layout';
import { usePublicSite } from '@/shared/lib/public-site';
import site from '../landing/Landing.module.css';
import styles from './HistoricArchive.module.css';

const PAGE_SIZE = 100;

const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const editionName = (edition: EditionSummary) =>
  edition.name ?? `Desafio X ${editionLabel(edition)}`;

/** Item da navegação por edição: a vigente ("em andamento") ou uma edição encerrada. */
type NavItem =
  | { key: 'current'; kind: 'current'; edition: EditionSummary }
  | {
      key: string;
      kind: 'closed';
      edition: EditionSummary;
      query: UseQueryResult<Winner[]> | undefined;
    };

/**
 * Acervo Histórico e Galeria de Vencedores (RF35/RF46). Tela pública compartilhada: abre dentro
 * da moldura do perfil logado (PublicLayout) e os cartões levam ao detalhe em /projetos/:id
 * mantendo o contexto (?from=/acervo). Abaixo do hero: um seletor editorial de edições, o pódio
 * em destaque (campeão em painel escuro + 2º/3º) e, por fim, os projetos da edição com filtros.
 */
export function HistoricArchivePage() {
  usePageHeader('Acervo Histórico', 'Galeria de vencedores e projetos das edições do Desafio X.');
  const publicSite = usePublicSite();

  const editionsQuery = useClosedEditions();
  const editions = useMemo(
    () =>
      [...(editionsQuery.data ?? [])].sort(
        (a, b) => b.edition.year - a.edition.year || b.edition.semester - a.edition.semester,
      ),
    [editionsQuery.data],
  );
  const currentEdition = useCurrentEdition().data?.edition ?? null;

  // Pódio de cada edição encerrada (uma consulta por edição).
  const winnersQueries = useQueries({
    queries: editions.map((item) => ({
      queryKey: publicKeys.winners(item.edition.id),
      queryFn: () => fetchEditionWinners(item.edition.id),
      staleTime: 5 * 60_000,
    })),
  });

  // Ordem do seletor: a edição vigente primeiro, depois as encerradas (mais recente → antiga).
  const navItems = useMemo<NavItem[]>(() => {
    const items: NavItem[] = [];
    if (currentEdition) {
      items.push({ key: 'current', kind: 'current', edition: currentEdition });
    }
    editions.forEach((item, index) => {
      items.push({
        key: String(item.edition.id),
        kind: 'closed',
        edition: item.edition,
        query: winnersQueries[index],
      });
    });
    return items;
  }, [currentEdition, editions, winnersQueries]);

  // Edição ativa: por padrão a encerrada mais recente (vencedores à vista); senão, a vigente.
  const [selectedKey, setSelectedKey] = useState('');
  const defaultKey = editions[0] ? String(editions[0].edition.id) : currentEdition ? 'current' : '';
  const activeKey = selectedKey || defaultKey;
  const activeItem = navItems.find((item) => item.key === activeKey) ?? navItems[0];

  // Visitante: faixa de abertura da landing + conteúdo centralizado; logado: moldura do perfil.
  const frame = (content: ReactNode) =>
    publicSite ? (
      <>
        <PublicPageHero
          wide
          eyebrow="Acervo do Desafio X"
          title="Acervo e vencedores"
          lead="Reveja os 3 vencedores de cada edição e os projetos das edições anteriores do Desafio X."
        >
          {editions.length > 0 && (
            <span className={site.heroChip}>
              {editions.length} {editions.length === 1 ? 'edição encerrada' : 'edições encerradas'}
            </span>
          )}
        </PublicPageHero>
        <div className={`${styles.page} ${styles.wide} ${site.pageBody}`}>{content}</div>
      </>
    ) : (
      <div className={`page-flush ${styles.page}`}>{content}</div>
    );

  if (editionsQuery.isLoading) {
    return frame(<Spinner label="Carregando o acervo…" />);
  }

  if (editionsQuery.isError) {
    return frame(
      <Alert
        tone="danger"
        title="Não foi possível carregar o acervo"
        action={
          <Button size="small" variant="secondary" onClick={() => void editionsQuery.refetch()}>
            Tentar de novo
          </Button>
        }
      >
        Verifique sua conexão e tente novamente.
      </Alert>,
    );
  }

  if (editions.length === 0 && !currentEdition) {
    return frame(
      <EmptyState
        title="Ainda não há edições no acervo"
        description="Quando uma edição for concluída e homologada, os vencedores e projetos aparecerão aqui."
      />,
    );
  }

  return frame(
    <>
      {!publicSite && (
        <section className={styles.hero}>
          <Badge tone="brand" shape="pill">
            Acervo do Desafio X
          </Badge>
          <h2 className={styles.heroTitle}>Acervo Histórico</h2>
          <p className={styles.heroSubtitle}>
            Reveja a galeria de vencedores e os projetos das edições anteriores do Desafio X.
          </p>
        </section>
      )}

      <EditionRail items={navItems} activeKey={activeKey} onSelect={setSelectedKey} />

      {activeItem && (
        <div className={styles.editionContent}>
          {activeItem.kind === 'current' ? (
            <ComingSoon edition={activeItem.edition} />
          ) : (
            <WinnersSection edition={activeItem.edition} query={activeItem.query} />
          )}

          <PastProjects edition={activeItem.edition} />
        </div>
      )}
    </>,
  );
}

/** Seletor editorial de edições: ano em destaque, semestre abaixo, com indicador de ativa. */
function EditionRail({
  items,
  activeKey,
  onSelect,
}: {
  items: NavItem[];
  activeKey: string;
  onSelect: (key: string) => void;
}) {
  return (
    <nav className={styles.rail} aria-label="Edições do acervo">
      {items.map((item) => {
        const active = item.key === activeKey;
        return (
          <button
            key={item.key}
            type="button"
            className={styles.railItem}
            data-active={active || undefined}
            aria-current={active ? 'true' : undefined}
            onClick={() => onSelect(item.key)}
          >
            <span className={styles.railName}>{editionName(item.edition)}</span>
            {item.kind === 'current' ? (
              <span className={styles.railLive}>
                <span className={styles.railDot} aria-hidden="true" />
                Em andamento
              </span>
            ) : (
              <span className={styles.railTag}>Encerrada</span>
            )}
          </button>
        );
      })}
    </nav>
  );
}

/** Edição vigente: resultados ainda não homologados — painel "em breve" na linguagem do pódio. */
function ComingSoon({ edition }: { edition: EditionSummary }) {
  return (
    <section className={styles.comingSoon} aria-label={`Vencedores de ${editionName(edition)}`}>
      <div className={styles.comingSoonMain}>
        <p className={styles.comingSoonKicker}>
          <span className={styles.livePulse} aria-hidden="true" />
          Edição em andamento
        </p>
        <h3 className={styles.comingSoonTitle}>{editionName(edition)}</h3>
        <p className={styles.comingSoonLead}>
          O pódio de vencedores será revelado quando a edição for encerrada e homologada.
        </p>
        <span className={styles.soonTag}>Em breve</span>
      </div>
      <ol className={styles.ghostPodium} aria-hidden="true">
        {[2, 1, 3].map((place) => (
          <li key={place} className={styles.ghostSlot} data-rank={place}>
            <span className={styles.ghostMedal}>{place}º</span>
            <span className={styles.ghostBar} />
            <span className={`${styles.ghostBar} ${styles.ghostBarShort}`} />
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * Os 3 vencedores de cada edição ficam no pódio. Se a edição premiou por categoria
 * (a mesma colocação se repete), há um pódio por categoria.
 */
function podiums(winners: Winner[]) {
  const awards = winners.map((winner) => winner.award);
  if (new Set(awards).size === awards.length) {
    return [{ label: 'Pódio da edição', category: null, places: winners }];
  }
  const groups = new Map<number, { label: string; category: string; places: Winner[] }>();
  for (const winner of winners) {
    const { id, name } = winner.category;
    const group = groups.get(id) ?? { label: name, category: name, places: [] };
    group.places.push(winner);
    groups.set(id, group);
  }
  return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
}

/** Pódio da edição encerrada: 1º lugar como campeão em destaque, 2º e 3º logo abaixo. */
function WinnersSection({
  edition,
  query,
}: {
  edition: EditionSummary;
  query: UseQueryResult<Winner[]> | undefined;
}) {
  const winners = [...(query?.data ?? [])].sort((a, b) => a.award - b.award);
  const loading = query?.isLoading ?? true;

  return (
    <section className={styles.winners} aria-label={`Vencedores de ${editionName(edition)}`}>
      <header className={styles.sectionHead}>
        <div>
          <p className={styles.sectionKicker}>Galeria de vencedores</p>
          <h3 className={styles.sectionTitle}>{editionName(edition)}</h3>
        </div>
        <span className={styles.editionStatus}>Pódio homologado</span>
      </header>

      {loading ? (
        <Spinner label="Carregando o pódio…" />
      ) : winners.length === 0 ? (
        <EmptyState
          title="Pódio em homologação"
          description="Os vencedores desta edição ainda não foram divulgados."
        />
      ) : (
        podiums(winners).map(({ label, category, places }) => {
          const ordered = [...places].sort((a, b) => a.award - b.award);
          return (
            <div key={label} className={styles.podiumGroup}>
              {category && <p className={styles.categoryTitle}>{category}</p>}
              <ol className={styles.podium} aria-label={label}>
                {ordered.map((winner) =>
                  winner.award === 1 ? (
                    <li key={winner.project.id} className={styles.podiumChampion}>
                      <ChampionCard winner={winner} />
                    </li>
                  ) : (
                    <li key={winner.project.id} className={styles.podiumSlot}>
                      <RunnerUpCard winner={winner} />
                    </li>
                  ),
                )}
              </ol>
            </div>
          );
        })
      )}
    </section>
  );
}

/** Seção "Projetos" da edição ativa: filtros (busca + curso/categoria/ODS) + grade. */
function PastProjects({ edition }: { edition: EditionSummary }) {
  const projectsQuery = usePublicProjects({ edition_id: edition.id, page_size: PAGE_SIZE });

  const [query, setQuery] = useState('');
  const [course, setCourse] = useState('');
  const [category, setCategory] = useState('');
  const [sdg, setSdg] = useState('');

  const projects = useMemo(() => projectsQuery.data?.results ?? [], [projectsQuery.data]);
  const courses = useMemo(
    () => [...new Map(projects.map((p) => [p.course.id, p.course])).values()],
    [projects],
  );
  const categories = useMemo(
    () => [
      ...new Map(
        projects.filter((p) => p.category).map((p) => [p.category!.id, p.category!]),
      ).values(),
    ],
    [projects],
  );
  const sdgs = useMemo(
    () =>
      [...new Map(projects.map((p) => [p.sdg.number, p.sdg])).values()].sort(
        (a, b) => a.number - b.number,
      ),
    [projects],
  );

  const visible = useMemo(() => {
    const term = normalize(query.trim());
    return projects.filter((p) => {
      if (course && String(p.course.id) !== course) return false;
      if (category && String(p.category?.id ?? '') !== category) return false;
      if (sdg && String(p.sdg.number) !== sdg) return false;
      if (!term) return true;
      return normalize(`${p.title} ${p.summary} ${p.course.name} ${p.sdg.title}`).includes(term);
    });
  }, [projects, query, course, category, sdg]);

  const hasFilters = query !== '' || course !== '' || category !== '' || sdg !== '';
  const clearFilters = () => {
    setQuery('');
    setCourse('');
    setCategory('');
    setSdg('');
  };

  return (
    <section aria-label="Projetos passados" className={styles.section}>
      <header className={styles.sectionHead}>
        <div>
          <p className={styles.sectionKicker}>Explorar o acervo</p>
          <h3 className={styles.sectionTitle}>Projetos desta edição</h3>
        </div>
        <span className={styles.sectionCount}>
          {visible.length} {visible.length === 1 ? 'projeto' : 'projetos'}
        </span>
      </header>

      <div className={styles.filters} role="search" aria-label="Filtrar projetos do acervo">
        <TextField
          label="Buscar projeto"
          type="search"
          placeholder="Buscar por palavra-chave..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Select
          label="Curso"
          value={course}
          onChange={(event) => setCourse(event.target.value)}
          options={[
            { value: '', label: 'Todos os cursos' },
            ...courses.map((c) => ({ value: String(c.id), label: c.name })),
          ]}
        />
        <Select
          label="Categoria"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          options={[
            { value: '', label: 'Todas as categorias' },
            ...categories.map((c) => ({ value: String(c.id), label: c.name })),
          ]}
        />
        <Select
          label="ODS"
          value={sdg}
          onChange={(event) => setSdg(event.target.value)}
          options={[
            { value: '', label: 'Todas as ODS' },
            ...sdgs.map((s) => ({ value: String(s.number), label: `ODS ${s.number}` })),
          ]}
        />
      </div>

      {projectsQuery.isLoading ? (
        <Spinner label="Carregando os projetos…" />
      ) : visible.length > 0 ? (
        <ul className={projectCardLayout.grid}>
          {visible.map((project) => (
            <li key={project.id}>
              <ProjectCard project={project} href={`/projetos/${project.id}?from=/acervo`} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title="Nenhum projeto encontrado"
          description="Ajuste a busca ou limpe os filtros para ver todos os projetos da edição."
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={clearFilters}>
                Limpar filtros
              </Button>
            ) : undefined
          }
        />
      )}
    </section>
  );
}
