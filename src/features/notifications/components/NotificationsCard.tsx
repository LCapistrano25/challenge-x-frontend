import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/shared/lib/cn';
import { Avatar, toneAt } from '@/shared/ui';
import { studentNotificationPath } from '../lib/links';
import { formatRelativeTime } from '../lib/relative-time';
import type { Notification } from '../types';
import styles from './NotificationsCard.module.css';

export interface NotificationsCardProps {
  notifications: Notification[];
  className?: string;
  /** Ação ao fim do cartão (ex.: "Ver regulamento" na Home sem equipe). */
  action?: ReactNode;
}

/** Lista curta das notificações mais recentes (GET /api/notifications). */
export function NotificationsCard({ notifications, className, action }: NotificationsCardProps) {
  return (
    <section className={cn(styles.card, className)} aria-labelledby="notifications-title">
      <h2 id="notifications-title" className={styles.title}>
        Notificações
      </h2>
      {notifications.length === 0 ? (
        <p className={styles.empty}>Nenhuma notificação por enquanto.</p>
      ) : (
        <ul className={styles.list}>
          {notifications.map((item, index) => {
            const path = studentNotificationPath(item.link);
            return (
              <li key={item.id} className={cn(styles.item, !item.read_at && styles.unread)}>
                <span className={styles.icon}>
                  <Avatar name={item.title} tone={toneAt(index)} />
                  {!item.read_at && <span className="sr-only">Não lida.</span>}
                </span>
                <span className={styles.text}>
                  <span className={styles.name}>
                    {path ? (
                      <Link to={path} className={styles.link}>
                        {item.title}
                      </Link>
                    ) : (
                      item.title
                    )}
                  </span>
                  <span className={styles.message}>{item.message}</span>
                </span>
                <time className={styles.time} dateTime={item.created_at}>
                  {formatRelativeTime(item.created_at)}
                </time>
              </li>
            );
          })}
        </ul>
      )}
      {action && <div className={styles.action}>{action}</div>}
    </section>
  );
}
