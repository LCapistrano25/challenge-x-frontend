import { useState } from 'react';
import { Button, CourseLabel, Modal } from '@/shared/ui';
import type { TeamProjectSummary } from '../types';
import styles from './ProjectPreviewDialog.module.css';

export interface ProjectPreviewDialogProps {
  teamName: string;
  /** Nulo enquanto a equipe não escolheu o desafio. */
  project: TeamProjectSummary | null;
}

/** Campos do resumo que têm texto; o que veio vazio não aparece. */
function projectFields(project: TeamProjectSummary) {
  const { challenge } = project;
  const fields: [string, string][] = [
    ['Título', project.title],
    ['Resumo', project.summary],
    ['Objetivo', project.objective],
    ['Desafio', challenge.description],
    ['Curso do desafio', challenge.course.name],
    ['ODS', `ODS ${challenge.sdg.number} · ${challenge.sdg.title}`],
    ['Eixo', project.category?.name ?? ''],
  ];
  return fields.filter(([, value]) => value.trim());
}

/** "Ver projeto": botão e diálogo com o resumo do projeto da equipe (só leitura). */
export function ProjectPreviewDialog({ teamName, project }: ProjectPreviewDialogProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" className={styles.trigger} onClick={() => setOpen(true)}>
        Ver projeto
      </Button>
      <Modal open={open} onOpenChange={setOpen} title={`Projeto da equipe ${teamName}`}>
        {project ? (
          <dl className={styles.list}>
            {projectFields(project).map(([label, value]) => (
              <div key={label} className={styles.item}>
                <dt>{label}</dt>
                <dd>{label === 'Curso do desafio' ? <CourseLabel name={value} /> : value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className={styles.empty}>A equipe ainda não escolheu um desafio.</p>
        )}
      </Modal>
    </>
  );
}
