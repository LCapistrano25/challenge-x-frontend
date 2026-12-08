import { useState, type CSSProperties, type ReactNode } from 'react';
import { isValidUrl } from '@/shared/lib/url';
import { Button, CourseLabel, Modal } from '@/shared/ui';
import type { TeamProjectSummary } from '../types';
import styles from './ProjectPreviewDialog.module.css';

export interface ProjectPreviewDialogProps {
  teamName: string;
  /** Nulo enquanto a equipe não escolheu o desafio. */
  project: TeamProjectSummary | null;
}

/** [rótulo, valor, ocupa a largura toda] */
type Field = [label: string, value: string, wide: boolean];

function referenceLink(value: string): ReactNode {
  const href = value.trim();
  if (!isValidUrl(href)) return value;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      Abrir referência<span className="sr-only"> (abre em outra aba)</span>
    </a>
  );
}

/** Seção só com os campos que têm texto; sem nenhum, não aparece. */
function Section({ title, fields }: { title: string; fields: Field[] }) {
  const filled = fields.filter(([, value]) => value.trim());
  if (!filled.length) return null;
  return (
    <section>
      <h3 className={styles.heading}>{title}</h3>
      <dl className={styles.fields}>
        {filled.map(([label, value, wide]) => (
          <div key={label} className={wide ? styles.wide : styles.field}>
            <dt>{label}</dt>
            <dd>{label === 'Link de referência' ? referenceLink(value) : value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function ProjectDetails({ project }: { project: TeamProjectSummary }) {
  const { challenge, category } = project;
  const sdgTone = { '--sdg': `var(--color-ods${challenge.sdg.number})` } as CSSProperties;
  return (
    <div className={styles.details}>
      <ul className={styles.tags}>
        {challenge.course.name.trim() && (
          <li className={styles.tag}>
            <span className="sr-only">Curso do desafio: </span>
            <CourseLabel name={challenge.course.name} />
          </li>
        )}
        <li className={`${styles.tag} ${styles.sdg}`} style={sdgTone}>
          ODS {challenge.sdg.number} · {challenge.sdg.title}
        </li>
        {category?.name.trim() && (
          <li className={styles.tag}>
            <span className="sr-only">Eixo: </span>
            {category.name}
          </li>
        )}
      </ul>

      {challenge.description.trim() && (
        <section className={styles.challenge}>
          <h3 className={styles.heading}>Desafio</h3>
          <p>{challenge.description}</p>
        </section>
      )}

      <Section
        title="A ideia"
        fields={[
          ['Resumo', project.summary, true],
          ['Objetivo', project.objective, true],
        ]}
      />
      <Section
        title="Como vai funcionar"
        fields={[
          ['Problema identificado', project.problem, true],
          ['Metodologia e plano de desenvolvimento', project.methodology, true],
          ['Público beneficiado', project.target_audience, false],
          ['Local de aplicação', project.location, false],
          ['Orientação docente', project.advisor_name, false],
          ['Link de referência', project.reference_url, false],
        ]}
      />
    </div>
  );
}

/** "Ver projeto": botão e diálogo com o resumo do projeto da equipe (só leitura). */
export function ProjectPreviewDialog({ teamName, project }: ProjectPreviewDialogProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" className={styles.trigger} onClick={() => setOpen(true)}>
        Ver projeto
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={
          <>
            <span className={styles.team}>
              {/^equipe\b/i.test(teamName) ? teamName : `Equipe ${teamName}`}
            </span>{' '}
            <span className={styles.projectTitle}>{project?.title.trim() || 'Projeto'}</span>
          </>
        }
      >
        {project ? (
          <ProjectDetails project={project} />
        ) : (
          <p className={styles.empty}>A equipe ainda não escolheu um desafio.</p>
        )}
      </Modal>
    </>
  );
}
