import { useId, useState } from 'react';
import { toTimelineSteps } from '@/shared/lib/stage-timeline';
import type { StageSchedule } from '@/shared/types/api';
import { Button, Stepper } from '@/shared/ui';
import styles from './PublicContent.module.css';

/** Cronograma da edição; no celular fica recolhido atrás de um botão. */
export function StageTimeline({ stages }: { stages: StageSchedule[] }) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <>
      <Button
        variant="secondary"
        className={styles.timelineToggle}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
      >
        Ver cronograma completo
      </Button>
      <div id={id} className={styles.timeline} data-open={open || undefined}>
        <Stepper variant="timeline" steps={toTimelineSteps(stages)} label="Cronograma da edição" />
      </div>
    </>
  );
}
