import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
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
