import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { PublicProject } from '../types';
import styles from './ProjectCard.module.css';
import { CourseLabel } from '@/shared/ui';

/** Luz que acompanha o cursor dentro do card. */
function trackPointer(event: PointerEvent<HTMLElement>) {
  const box = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty('--mx', `${event.clientX - box.left}px`);
  event.currentTarget.style.setProperty('--my', `${event.clientY - box.top}px`);
}

export interface ProjectCardProps {
  project: PublicProject;
  /** Rota de detalhe. Padrão: /projetos/:id. */
  href?: string;
  /** Selo sobre a arte (ex.: colocação no acervo). */
  badge?: ReactNode;
}

/**
 * Card de projeto (RF45), o mesmo para visitantes e usuários logados:
 * a faixa lateral e o nome da ODS levam a cor dela.
 */
export function ProjectCard({
  project,
  href = `/projetos/${project.id}`,
  badge,
}: ProjectCardProps) {
  const total = project.members.length;
  const titleId = `project-card-${project.id}`;
  const tone = { '--sdg': `var(--color-ods${project.sdg.number})` } as CSSProperties;

  return (
    <article
      className={styles.card}
      style={tone}
      onPointerMove={trackPointer}
      aria-labelledby={titleId}
    >
      <div className={styles.body}>
        {badge && <span className={styles.badge}>{badge}</span>}
        <p className={styles.meta}>
          ODS {project.sdg.number} · {project.sdg.title}
        </p>
        <h3 id={titleId} className={styles.title}>
          {project.title}
        </h3>
        <p className={styles.summary}>{project.summary}</p>
        <ul className={styles.tags} aria-label="Dados do projeto">
          <li>
            <CourseLabel name={project.course.name} />
          </li>
          {project.category && <li>{project.category.name}</li>}
          <li>{`${total} ${total === 1 ? 'integrante' : 'integrantes'}`}</li>
        </ul>
        <Link to={href} className={styles.link} aria-label={`Ver projeto ${project.title}`}>
          Ver projeto <span aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
  );
}

/** Destaque das telas iniciais: até 3 projetos na grade. */
export function ProjectHighlights({ projects }: { projects: PublicProject[] }) {
  return (
    <ul className={styles.grid} aria-label="Projetos da edição">
      {projects.map((project) => (
        <li key={project.id}>
          <ProjectCard project={project} />
        </li>
      ))}
    </ul>
  );
}
