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

/** Primeira etapa ainda não iniciada, pela ordem, depois da aberta (se houver). */
export function nextStage(stages: StageSchedule[]): StageSchedule | null {
  const open = stages.find((stage) => stage.phase_status === 'OPEN');
  const upcoming = stages
    .filter((stage) => stage.phase_status === 'UPCOMING' && (!open || stage.order > open.order))
    .sort((a, b) => a.order - b.order);
  return upcoming[0] ?? null;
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
