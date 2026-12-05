import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { PublicProject } from '../types';
import styles from './Landing.module.css';

/** Luz que acompanha o cursor dentro do card. */
function trackPointer(event: PointerEvent<HTMLElement>) {
  const box = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty('--mx', `${event.clientX - box.left}px`);
  event.currentTarget.style.setProperty('--my', `${event.clientY - box.top}px`);
}

interface PublicProjectCardProps {
  project: PublicProject;
  /** Rota de detalhe. Padrão: /projetos/:id. */
  href?: string;
  /** Selo sobre a arte (ex.: colocação no acervo). */
  badge?: ReactNode;
}

/** Card do Painel Público: identidade visual gerada a partir da ODS do projeto (RF45). */
export function PublicProjectCard({
  project,
  href = `/projetos/${project.id}`,
  badge,
}: PublicProjectCardProps) {
  const total = project.members.length;
  const titleId = `public-project-${project.id}`;
  const tone = { '--sdg': `var(--color-ods${project.sdg.number})` } as CSSProperties;

  return (
    <article
      className={styles.projectCard}
      style={tone}
      onPointerMove={trackPointer}
      aria-labelledby={titleId}
    >
      <div className={styles.projectArt} aria-hidden={badge ? undefined : true}>
        <span className={styles.projectSdgNumber} aria-hidden="true">
          {String(project.sdg.number).padStart(2, '0')}
        </span>
        <span className={styles.projectRings} aria-hidden="true" />
        {badge && <span className={styles.projectBadge}>{badge}</span>}
      </div>
      <div className={styles.projectBody}>
        <p className={styles.projectMeta}>
          ODS {project.sdg.number} · {project.sdg.title}
        </p>
        <h3 id={titleId} className={styles.projectTitle}>
          {project.title}
        </h3>
        <p className={styles.projectSummary}>{project.summary}</p>
        <ul className={styles.projectTags} aria-label="Dados do projeto">
          <li>{project.course.name}</li>
          {project.category && <li>{project.category.name}</li>}
          <li>{`${total} ${total === 1 ? 'integrante' : 'integrantes'}`}</li>
        </ul>
        <Link to={href} className={styles.projectLink} aria-label={`Ver projeto ${project.title}`}>
          Ver projeto <span aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
  );
}
