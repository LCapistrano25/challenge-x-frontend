import { useQueryClient } from '@tanstack/react-query';
import { Button, notify } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';
import { availableTeamsKey, useCreateJoinRequest } from '../hooks/useTeamFormation';
import { describeTeamError, isTeamStateConflict } from '../lib/team-formation';
import type { JoinRequest, TeamListing } from '../types';
import styles from './FindTeam.module.css';

export interface JoinTeamButtonProps {
  team: Pick<TeamListing, 'id' | 'name' | 'available_slots'>;
  /** Solicitação PENDING do aluno para esta equipe, se houver. */
  pendingRequest?: JoinRequest;
  /** Prazo fora da formação ou aluno já em equipe. */
  blocked?: boolean;
  className?: string;
}

/**
 * Estados do Figma: "Solicitar entrada" (primário) e "Solicitação enviada" (secundário).
 * A solicitação pendente fica aguardando a liderança (o contrato não prevê cancelar); equipe
 * lotada não aceita novas solicitações.
 */
export function JoinTeamButton({
  team,
  pendingRequest,
  blocked = false,
  className,
}: JoinTeamButtonProps) {
  const queryClient = useQueryClient();
  const createRequest = useCreateJoinRequest();

  function handleRequest() {
    createRequest.mutate(team.id, {
      onSuccess: () => notify.success(`Solicitação enviada para ${team.name}.`),
      onError: (error) => {
        notify.error(describeTeamError(error, 'Não foi possível enviar a solicitação.'));
        // Vagas ou prazo mudaram desde a última busca: atualiza a lista.
        if (isTeamStateConflict(error))
          void queryClient.invalidateQueries({ queryKey: availableTeamsKey });
      },
    });
  }

  if (pendingRequest) {
    return (
      <Button variant="secondary" size="large" className={cn(styles.action, className)} disabled>
        Solicitação enviada
      </Button>
    );
  }

  if (team.available_slots <= 0) {
    return (
      <Button size="large" className={cn(styles.action, className)} disabled>
        Equipe completa
      </Button>
    );
  }

  return (
    <Button
      size="large"
      className={cn(styles.action, className)}
      onClick={handleRequest}
      loading={createRequest.isPending}
      disabled={blocked}
      aria-label={`Solicitar entrada em ${team.name}`}
    >
      Solicitar entrada
    </Button>
  );
}
