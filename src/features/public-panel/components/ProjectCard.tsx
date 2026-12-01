import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useDragScroll } from '@/shared/lib/use-drag-scroll';
import type { PublicProject } from '../types';
import styles from './ProjectCard.module.css';

export interface ProjectCardProps {
  project: PublicProject;
  /** Rota de detalhe. Padrão: vitrine pública (/projetos/:id). */
  href?: string;
}

/** Card da vitrine de projetos (identidade pública do projeto, RF34/RF45). */
export function ProjectCard({ project, href = `/projetos/${project.id}` }: ProjectCardProps) {
  const odsColor = { '--ods-color': `var(--color-ods${project.sdg.number})` } as CSSProperties;
  const titleId = `project-${project.id}`;
  const total = project.members.length;

  return (
    <article className={styles.card} aria-labelledby={titleId}>
      <p className={styles.ods}>
        <span className={styles.dot} style={odsColor} aria-hidden="true" />
        <span className={styles.odsText}>{`ODS ${project.sdg.number} · ${project.sdg.title}`}</span>
      </p>
      <h3 id={titleId} className={styles.name}>
        {project.title}
      </h3>
      <p className={styles.course}>{project.course.name}</p>
      <p className={styles.description}>{project.summary}</p>
      <div className={styles.footer}>
        <span>{`${total} ${total === 1 ? 'integrante' : 'integrantes'}`}</span>
        {/* O link cobre o cartão inteiro (CSS): o clique em qualquer ponto abre o projeto. */}
        <Link to={href} className={styles.cta} aria-label={`Ver projeto ${project.title}`}>
          Ver projeto <span aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
  );
}

/** Lista horizontal com barra de rolagem; arrasta com o mouse ou com o dedo. */
export function ProjectCarousel({ projects }: { projects: PublicProject[] }) {
  const ref = useDragScroll<HTMLUListElement>();

  return (
    <ul ref={ref} className={styles.carousel} aria-label="Projetos da edição">
      {projects.map((project) => (
        <li key={project.id}>
          <ProjectCard project={project} />
        </li>
      ))}
    </ul>
  );
}
