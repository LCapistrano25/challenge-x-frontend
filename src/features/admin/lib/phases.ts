import type { Stage } from '../types';
import { formatDay, toDateInput } from './dates';

/** Momento de cada etapa no destaque "Acontecendo agora" do painel. */
export type PhaseState = 'done' | 'current' | 'next' | 'later';

export const PHASE_LABEL: Record<PhaseState, string> = {
  done: 'Concluída',
  current: 'Em andamento',
  next: 'A seguir',
  later: 'Depois',
};

export interface Phase {
  stage: Stage;
  startDay: string;
  endDay: string;
  state: PhaseState;
}

/** Dias inteiros entre dois dias (AAAA-MM-DD): fim − início. */
export function daysBetween(fromDay: string, toDay: string): number {
  const from = Date.parse(`${fromDay}T00:00:00Z`);
  const to = Date.parse(`${toDay}T00:00:00Z`);
  if (Number.isNaN(from) || Number.isNaN(to)) return 0;
  return Math.round((to - from) / 86_400_000);
}

/** "A, B e C" para uma lista de nomes. */
export function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

/** Classifica cada etapa pelo dia de hoje; a 1ª futura vira "A seguir", as demais "Depois". */
export function buildPhases(stages: Stage[], today: string): Phase[] {
  const phases: Phase[] = stages.map((stage) => {
    const startDay = toDateInput(stage.starts_at);
    const endDay = toDateInput(stage.ends_at);
    let state: PhaseState;
    if (endDay && endDay < today) state = 'done';
    else if (startDay && startDay <= today) state = 'current';
    else state = 'later';
    return { stage, startDay, endDay, state };
  });
  const firstUpcoming = phases.find((phase) => phase.state === 'later');
  if (firstUpcoming) firstUpcoming.state = 'next';
  return phases;
}

const countdown = (days: number) => (days === 1 ? 'Falta 1 dia' : `Faltam ${days} dias`);

/** Título e frase do destaque "Acontecendo agora", a partir das etapas e do dia de hoje. */
export function heroFromPhases(phases: Phase[], today: string): { headline: string; lead: string } {
  const current = phases.filter((phase) => phase.state === 'current' && phase.endDay);
  if (current.length > 0) {
    const nextEnd = current.map((phase) => phase.endDay).sort()[0]!;
    const ending = current.filter((phase) => phase.endDay === nextEnd).map((p) => p.stage.name);
    const remaining = daysBetween(today, nextEnd);
    const verb = ending.length > 1 ? 'terminam' : 'termina';
    return {
      headline: remaining <= 0 ? 'Último dia' : countdown(remaining),
      lead: `${listNames(ending)} ${verb} em ${formatDay(nextEnd)}.`,
    };
  }
  // A etapa que começa hoje já está "em andamento" (buildPhases), então a próxima está no futuro.
  const next = phases.find((phase) => phase.state === 'next');
  if (next && next.startDay) {
    return {
      headline: countdown(daysBetween(today, next.startDay)),
      lead: `${next.stage.name} começa em ${formatDay(next.startDay)}.`,
    };
  }
  return { headline: 'Momento final', lead: 'Todas as etapas do cronograma foram concluídas.' };
}
