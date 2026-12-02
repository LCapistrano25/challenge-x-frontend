import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import styles from './TeamHome.module.css';

export interface StatCardProps {
  icon: ReactNode;
  title: string;
  value: ReactNode;
  description: string;
}

export function StatCard({ icon, title, value, description }: StatCardProps) {
  return (
    <li className={cn(styles.card, styles.stat)}>
      <div className={styles.statHeader}>
        <span className={styles.statIcon}>{icon}</span>
        <h3 className={styles.title}>{title}</h3>
      </div>
      <p className={styles.statValue}>{value}</p>
      <p className={styles.statDescription}>{description}</p>
    </li>
  );
}
