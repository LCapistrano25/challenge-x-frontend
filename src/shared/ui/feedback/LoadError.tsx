import type { ReactNode } from 'react';
import { Button } from '../Button/Button';
import { Alert } from './Alert';

type LoadErrorProps = (
  | { /** Complemento de "Não foi possível carregar …". */ what: string; title?: never }
  | { what?: never; title: string }
) & {
  /** Normalmente o refetch da query que falhou. */
  onRetry: () => void;
  children?: ReactNode;
};

/** Erro de carregamento com a ação "Tentar novamente". */
export function LoadError({ what, title, onRetry, children }: LoadErrorProps) {
  return (
    <Alert
      tone="danger"
      title={title ?? `Não foi possível carregar ${what}.`}
      action={
        <Button variant="secondary" size="small" onClick={onRetry}>
          Tentar novamente
        </Button>
      }
    >
      {children ?? 'Verifique sua conexão e tente novamente.'}
    </Alert>
  );
}
