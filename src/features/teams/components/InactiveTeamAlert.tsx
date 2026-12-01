import { Alert } from '@/shared/ui';
import type { Team } from '../types';

/** Equipe desclassificada ou desfeita: só consulta (a API recusa as ações). */
export function InactiveTeamAlert({ team }: { team: Team }) {
  const label = team.status === 'DISBANDED' ? 'desfeita' : 'desclassificada';
  return (
    <Alert tone="danger" title={`Equipe ${label}`}>
      A equipe {team.name} não participa mais desta edição e não pode ser alterada.
      {team.disqualification_reason && ` Motivo: ${team.disqualification_reason}`}
    </Alert>
  );
}
