import { useId } from 'react';
import { isValidUrl } from '../lib/project-registration';
import type { ProjectDetails } from '../types';
import styles from './ProjectDetailFields.module.css';

type DetailKey = keyof ProjectDetails | 'objective';

const FIELDS: [DetailKey, string][] = [
  ['objective', 'Objetivo geral'],
  ['problem', 'Problema identificado'],
  ['methodology', 'Metodologia e plano de desenvolvimento'],
  ['target_audience', 'Público beneficiado'],
  ['location', 'Local de aplicação'],
  ['advisor_name', 'Docente orientadora'],
  ['advisor_email', 'E-mail da orientadora'],
  ['reference_url', 'Link de referência'],
];

export interface ProjectDetailFieldsProps {
  details: Partial<ProjectDetails> & { objective?: string | null };
  /** Para a página usar o estilo dos cartões dela. */
  className?: string;
  titleClassName?: string;
}

/** Dados descritivos do projeto: só o que foi preenchido; sem nada, não há seção. */
export function ProjectDetailFields({
  details,
  className = styles.card,
  titleClassName = styles.title,
}: ProjectDetailFieldsProps) {
  const titleId = useId();
  const filled = FIELDS.flatMap(([key, label]) => {
    const value = details[key]?.trim();
    return value ? [{ key, label, value }] : [];
  });
  if (filled.length === 0) return null;

  return (
    <section className={className} aria-labelledby={titleId}>
      <h3 id={titleId} className={titleClassName}>
        Detalhes do projeto
      </h3>
      <dl className={styles.list}>
        {filled.map(({ key, label, value }) => (
          <div key={key}>
            <dt className={styles.label}>{label}</dt>
            <dd className={styles.value}>
              {key === 'reference_url' && isValidUrl(value) ? (
                <a href={value} target="_blank" rel="noopener noreferrer">
                  {value}
                </a>
              ) : (
                value
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
