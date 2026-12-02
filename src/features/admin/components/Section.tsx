import { useId, type ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { EmptyState, LoadError, Spinner } from '@/shared/ui';
import { describeSetupError } from '../lib/errors';
import styles from './Admin.module.css';

interface SectionProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}

/** Cartão com título acessível (aria-labelledby) e ações à direita. */
export function Section({ title, description, actions, children }: SectionProps) {
  const id = useId();
  return (
    <section className={styles.card} aria-labelledby={id}>
      <div className={styles.cardHeader}>
        <div>
          <h2 id={id} className={styles.cardTitle}>
            {title}
          </h2>
          {description && <p className={styles.muted}>{description}</p>}
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
      {children}
    </section>
  );
}

interface QueryStateProps<T> {
  query: UseQueryResult<T>;
  loadingLabel: string;
  errorTitle: string;
  isEmpty?: (data: T) => boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyIcon?: ReactNode;
  emptyNote?: ReactNode;
  emptyAction?: ReactNode;
  children: (data: T) => ReactNode;
}

/** Estados de carregamento, erro e vazio de uma consulta; renderiza os dados quando prontos. */
export function QueryState<T>({
  query,
  loadingLabel,
  errorTitle,
  isEmpty,
  emptyTitle = 'Nada cadastrado ainda',
  emptyDescription,
  emptyIcon,
  emptyNote,
  emptyAction,
  children,
}: QueryStateProps<T>) {
  if (query.isPending) {
    return (
      <div className={styles.center}>
        <Spinner label={loadingLabel} />
      </div>
    );
  }
  if (query.isError) {
    return (
      <LoadError title={errorTitle} onRetry={() => void query.refetch()}>
        {describeSetupError(query.error, 'Verifique sua conexão e tente novamente.')}
      </LoadError>
    );
  }
  if (isEmpty?.(query.data)) {
    return (
      <EmptyState
        icon={emptyIcon}
        title={emptyTitle}
        description={emptyDescription}
        note={emptyNote}
        action={emptyAction}
      />
    );
  }
  return <>{children(query.data)}</>;
}
