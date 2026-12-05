import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { usePublicProjects } from '../../hooks/usePublicPanel';
import { reveal } from '../motion';
import { PublicProjectCard } from '../PublicProjectCard';
import styles from '../Landing.module.css';

const ON_HOME = { page_size: 3 } as const;

export function ProjectsSection() {
  const projects = usePublicProjects(ON_HOME);
  const list = projects.data?.results.slice(0, 3) ?? [];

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
          <motion.div {...reveal(0.2)}>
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
          <ul className={styles.projectGrid} aria-label="Projetos da edição">
            {list.map((project, index) => (
              <motion.li key={project.id} {...reveal(index * 0.1)}>
                <PublicProjectCard project={project} />
              </motion.li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
