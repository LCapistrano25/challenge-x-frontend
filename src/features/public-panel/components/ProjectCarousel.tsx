import { useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { PublicProject } from '../types';
import { ProjectCard } from './ProjectCard';
import styles from './ProjectCarousel.module.css';

export interface ProjectCarouselProps {
  projects: PublicProject[];
  /** Total de projetos publicados, para o card final "Ver mais". */
  total: number;
  /** Título e links à esquerda das setas. */
  header?: ReactNode;
  id?: string;
}

/** Carrossel horizontal de projetos (deslize ou setas), com o atalho para a vitrine no fim. */
export function ProjectCarousel({
  projects,
  total,
  header,
  id = 'projects-carousel',
}: ProjectCarouselProps) {
  const track = useRef<HTMLUListElement>(null);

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
    <div className={styles.root}>
      <div className={styles.head}>
        <div className={styles.headText}>{header}</div>
        <div className={styles.controls}>
          <button
            type="button"
            className={styles.arrow}
            onClick={() => slide(-1)}
            aria-label="Projetos anteriores"
            aria-controls={id}
          >
            <span aria-hidden="true">←</span>
          </button>
          <button
            type="button"
            className={styles.arrow}
            onClick={() => slide(1)}
            aria-label="Próximos projetos"
            aria-controls={id}
          >
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
      <ul ref={track} id={id} className={styles.track} aria-label="Projetos da edição">
        {projects.map((project) => (
          <li key={project.id}>
            <ProjectCard project={project} />
          </li>
        ))}
        <li>
          <Link to="/projetos" className={styles.more}>
            <span className={styles.moreIcon} aria-hidden="true">
              →
            </span>
            <strong>Ver mais projetos</strong>
            <span>
              {total > projects.length
                ? `Mais ${total - projects.length} na vitrine completa`
                : 'Busque e filtre na vitrine completa'}
            </span>
          </Link>
        </li>
      </ul>
    </div>
  );
}
