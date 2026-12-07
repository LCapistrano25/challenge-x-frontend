import { useId } from 'react';
import { Alert, Button, Spinner } from '@/shared/ui';
import { useProjectRevisions } from '../hooks/useProjectRegistration';
import { formatDateAtTime } from '../lib/deliverables';
import { PROJECT_TEXT_LABEL } from '../lib/project-registration';
import styles from './ProjectHistory.module.css';

const shown = (value: string) => value || '(em branco)';

/** Histórico de alterações dos textos do projeto (RF30). Somente leitura. */
export function ProjectHistory({ projectId }: { projectId: number }) {
  const titleId = useId();
  const { data, isPending, refetch } = useProjectRevisions(projectId);

  return (
    <section className={styles.card} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.title}>
        Histórico de alterações
      </h2>
      {isPending ? (
        <Spinner label="Carregando o histórico…" />
      ) : !data ? (
        <Alert
          tone="danger"
          title="Não foi possível carregar o histórico."
          action={
            <Button variant="secondary" size="small" onClick={() => void refetch()}>
              Tentar de novo
            </Button>
          }
        >
          Verifique sua conexão e tente novamente.
        </Alert>
      ) : data.length === 0 ? (
        <p className={styles.muted}>Nenhuma alteração registrada.</p>
      ) : (
        <ol className={styles.list}>
          {data.map((revision) => (
            <li key={revision.id} className={styles.revision}>
              <p className={styles.muted}>
                <strong className={styles.author}>{revision.edited_by.name}</strong>
                {' · '}
                <time dateTime={revision.created_at}>{formatDateAtTime(revision.created_at)}</time>
              </p>
              {revision.changes.map((change) => (
                <div key={change.field}>
                  <h3 className={styles.field}>{PROJECT_TEXT_LABEL[change.field]}</h3>
                  <dl className={styles.diff}>
                    <dt>Antes</dt>
                    <dd>{shown(change.previous)}</dd>
                    <dt>Depois</dt>
                    <dd>{shown(change.current)}</dd>
                  </dl>
                </div>
              ))}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
