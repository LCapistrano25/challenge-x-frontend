import { ButtonLink, EmptyState } from '@/shared/ui';

/** Antes da primeira publicação e depois do encerramento. */
export function NoOpenEdition() {
  return (
    <EmptyState
      title="Nenhuma edição aberta no momento"
      description="As edições encerradas, com os vencedores, ficam no acervo."
      action={<ButtonLink to="/acervo">Ver acervo</ButtonLink>}
    />
  );
}
