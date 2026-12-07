import { motion } from 'motion/react';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { usePublicProjects } from '../../hooks/usePublicPanel';
import { reveal } from '../motion';
import { ProjectCard } from '../../components/ProjectCard';
import styles from '../Landing.module.css';

// Carrossel da home: alguns projetos e, no fim, o atalho para a vitrine completa.
const ON_HOME = { page_size: 8 } as const;

export function ProjectsSection() {
  const projects = usePublicProjects(ON_HOME);
  const list = projects.data?.results.slice(0, ON_HOME.page_size) ?? [];
  const total = projects.data?.count ?? 0;
  const track = useRef<HTMLUListElement>(null);

  // Avança cerca de um card por clique (a largura do primeiro item + o espaço entre eles).
  function slide(direction: 1 | -1) {
    const node = track.current;
    const item = node?.firstElementChild as HTMLElement | null;
    if (!node || !item) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    node.scrollBy({
      left: direction * (item.offsetWidth + 20),
      behavior: reduce ? 'auto' : 'smooth',
    });
  }

  return (
    <section id="projetos" className={styles.projects} aria-labelledby="projects-title">
      <div className={styles.container}>
        <div className={styles.projectsHead}>
          <div>
            <motion.p className={styles.eyebrow} {...reveal()}>
              Projetos em destaque
            </motion.p>
            <motion.h2 id="projects-title" className={styles.sectionTitle} {...reveal(0.1)}>
              O que as equipes estão construindo.
            </motion.h2>
          </div>
          <motion.div className={styles.carouselControls} {...reveal(0.2)}>
            {list.length > 0 && (
              <>
                <button
                  type="button"
                  className={styles.carouselArrow}
                  onClick={() => slide(-1)}
                  aria-label="Projetos anteriores"
                  aria-controls="projects-carousel"
                >
                  <span aria-hidden="true">←</span>
                </button>
                <button
                  type="button"
                  className={styles.carouselArrow}
                  onClick={() => slide(1)}
                  aria-label="Próximos projetos"
                  aria-controls="projects-carousel"
                >
                  <span aria-hidden="true">→</span>
                </button>
              </>
            )}
            <Link to="/projetos" className={styles.btnOutline}>
              Ver todos os projetos <span aria-hidden="true">→</span>
            </Link>
          </motion.div>
        </div>

        {projects.isLoading && (
          <ul className={styles.projectGrid} aria-label="Carregando projetos">
            {[0, 1, 2].map((key) => (
              <li key={key} className={styles.projectSkeleton} />
            ))}
          </ul>
        )}

        {projects.error && !projects.data && (
          <div className={styles.inlineNotice}>
            <p>Não foi possível carregar os projetos.</p>
            <button
              type="button"
              className={styles.btnOutline}
              onClick={() => void projects.refetch()}
            >
              Tentar novamente
            </button>
          </div>
        )}

        {projects.data && list.length === 0 && (
          <div className={styles.inlineNotice}>
            <p>
              <strong>Nenhum projeto publicado ainda</strong>
            </p>
            <p>Os projetos aparecerão aqui quando estiverem disponíveis.</p>
          </div>
        )}

        {list.length > 0 && (
          <ul
            ref={track}
            id="projects-carousel"
            className={styles.carousel}
            aria-label="Projetos da edição"
          >
            {list.map((project, index) => (
              <motion.li key={project.id} {...reveal(Math.min(index, 3) * 0.1)}>
                <ProjectCard project={project} />
              </motion.li>
            ))}
            <li>
              <Link to="/projetos" className={styles.carouselMore}>
                <span className={styles.carouselMoreIcon} aria-hidden="true">
                  →
                </span>
                <strong>Ver mais projetos</strong>
                <span>
                  {total > list.length
                    ? `Mais ${total - list.length} na vitrine completa`
                    : 'Busque e filtre na vitrine completa'}
                </span>
              </Link>
            </li>
          </ul>
        )}
      </div>
    </section>
  );
}
