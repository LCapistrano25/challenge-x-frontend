import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { INVITATION_STATUS_LABEL } from '../../lib/evaluators';
import type { InvitationStatus } from '../../types';
import styles from './Registry.module.css';

type PillTone = 'warning' | 'success' | 'muted' | 'danger';
const PILL_CLASS: Record<PillTone, string | undefined> = {
  warning: styles.pillWarning,
  success: styles.pillSuccess,
  muted: styles.pillMuted,
  danger: styles.pillDanger,
};

export function Pill({ tone, children }: { tone: PillTone; children: ReactNode }) {
  return <span className={cn(styles.pill, PILL_CLASS[tone])}>{children}</span>;
}

const INVITATION_TONE: Record<InvitationStatus, PillTone> = {
  PENDING: 'warning',
  ACCEPTED: 'success',
  DECLINED: 'danger',
};

export const InvitationPill = ({ status }: { status: InvitationStatus }) => (
  <Pill tone={INVITATION_TONE[status]}>{INVITATION_STATUS_LABEL[status]}</Pill>
);
