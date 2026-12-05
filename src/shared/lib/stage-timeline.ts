import type { Step, StepStatus } from '@/shared/ui';
import type { PhaseStatus, StageSchedule } from '@/shared/types/api';

const STEP_STATUS: Record<PhaseStatus, StepStatus> = {
  FINISHED: 'done',
  OPEN: 'current',
  UPCOMING: 'upcoming',
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

/** Hoje, em Brasília, é o dia do prazo e ele ainda não venceu. */
export function isLastDay(endsAt: string, now = new Date()) {
  return now < new Date(endsAt) && formatDate(endsAt) === formatDate(now.toISOString());
}

/** Prazo da equipe por etapa, quando a tela o conhece (#368). */
type TeamDeadline = (stageId: number) => string | null | undefined;

const noTeamDeadline: TeamDeadline = () => null;

/** O phase_status segue o prazo geral: a etapa prorrogada vem FINISHED e ainda vale para a equipe. */
function isExtended(stage: StageSchedule, teamEndsAt: TeamDeadline, now: Date) {
  const team = teamEndsAt(stage.id);
  return Boolean(team) && new Date(team!) > now && new Date(team!) > new Date(stage.ends_at);
}

/** Entre as abertas e as prorrogadas ainda no prazo, a que vence primeiro para a equipe. */
export function currentStage(
  stages: StageSchedule[],
  teamEndsAt = noTeamDeadline,
  now = new Date(),
): StageSchedule | null {
  const deadline = (stage: StageSchedule) =>
    new Date(teamEndsAt(stage.id) ?? stage.ends_at).getTime();
  const running = stages
    .filter((stage) => stage.phase_status === 'OPEN' || isExtended(stage, teamEndsAt, now))
    .sort((a, b) => deadline(a) - deadline(b));
  return running[0] ?? null;
}

/** Primeira etapa, pela ordem, ainda não encerrada depois da atual (se houver). */
export function nextStage(
  stages: StageSchedule[],
  teamEndsAt = noTeamDeadline,
  now = new Date(),
): StageSchedule | null {
  const current = currentStage(stages, teamEndsAt, now);
  const pending = stages
    .filter(
      (stage) =>
        stage !== current &&
        (!current || stage.order > current.order) &&
        (stage.phase_status !== 'FINISHED' || isExtended(stage, teamEndsAt, now)),
    )
    .sort((a, b) => a.order - b.order);
  return pending[0] ?? null;
}

/** Percentual decorrido da etapa em andamento (0–100). */
export function stageProgress(
  stage: Pick<StageSchedule, 'starts_at' | 'ends_at'>,
  now = new Date(),
) {
  const start = new Date(stage.starts_at).getTime();
  const end = new Date(stage.ends_at).getTime();
  if (end <= start) return 100;
  const ratio = (now.getTime() - start) / (end - start);
  return Math.round(Math.min(1, Math.max(0, ratio)) * 100);
}

/** Converte o cronograma da API (StageSchedule[]) para os passos do Stepper. */
export function toTimelineSteps(stages: StageSchedule[], now = new Date()): Step[] {
  return [...stages]
    .sort((a, b) => a.order - b.order)
    .map((stage) => ({
      id: String(stage.id),
      label: stage.name,
      date: formatDate(stage.starts_at),
      status: STEP_STATUS[stage.phase_status],
      progress: stage.phase_status === 'OPEN' ? stageProgress(stage, now) : undefined,
    }));
}
