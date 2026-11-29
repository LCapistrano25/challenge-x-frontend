import { getApiError } from '@/shared/lib/api-error';
import { Alert, Button, ButtonLink, EmptyState } from '@/shared/ui';

/** Erro das telas do avaliador: formulário não publicado (409), fora da abrangência (404) ou rede. */
export function FinalQueryError({
  error,
  what,
  onRetry,
}: {
  error: unknown;
  what: string;
  onRetry: () => void;
}) {
  const apiError = getApiError(error);

  if (apiError?.code === 'final_form_not_published') {
    return (
      <EmptyState
        title="Avaliação final ainda não liberada"
        description="O formulário da etapa final ainda não foi publicado pela coordenação. Volte mais tarde."
      />
    );
  }

  // Sem erro = consulta desativada por id inválido na URL: mesmo caso do 404.
  if (apiError?.status === 404 || !error) {
    return (
      <EmptyState
        title="Projeto não encontrado"
        description="O projeto não é finalista ou não está na sua abrangência de avaliação."
        action={<ButtonLink to="/avaliador">Ver projetos finalistas</ButtonLink>}
      />
    );
  }

  return (
    <Alert
      tone="danger"
      title={`Não foi possível carregar ${what}.`}
      action={
        <Button variant="secondary" size="small" onClick={onRetry}>
          Tentar novamente
        </Button>
      }
    >
      Verifique sua conexão e tente novamente.
    </Alert>
  );
}
