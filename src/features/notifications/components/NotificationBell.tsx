import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { Button, IconBell, Spinner, notify } from '@/shared/ui';
import { useMarkNotificationRead, useNotifications } from '../hooks/useNotifications';
import { notificationPath } from '../lib/links';
import { formatRelativeTime } from '../lib/relative-time';
import styles from './NotificationBell.module.css';

const UNREAD_POLL_MS = 60_000;

/**
 * Sino do cabeçalho, para todos os perfis logados: contador de não lidas e lista dos avisos
 * mais recentes, com "marcar como lida" e o link para a tela do perfil (GET /api/notifications).
 */
export function NotificationBell() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const unread = useNotifications(
    { unread: true, page_size: 1 },
    { enabled: !!user, refetchInterval: UNREAD_POLL_MS },
  );
  const list = useNotifications({ page_size: 20 }, { enabled: !!user && open });
  const markRead = useMarkNotificationRead();

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  if (!user) return null;
  const count = unread.data?.count ?? 0;
  const label =
    count > 0 ? `Notificações, ${count} ${count === 1 ? 'não lida' : 'não lidas'}` : 'Notificações';

  return (
    <div
      ref={root}
      className={styles.root}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        setOpen(false);
        button.current?.focus();
      }}
    >
      <button
        ref={button}
        type="button"
        className={styles.bell}
        aria-label={label}
        aria-expanded={open}
        aria-controls="notification-panel"
        onClick={() => setOpen((current) => !current)}
      >
        <IconBell size={22} aria-hidden="true" />
        {count > 0 && (
          <span className={styles.badge} aria-hidden="true">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>
      {open && (
        <section id="notification-panel" className={styles.panel} aria-label="Notificações">
          <h2 className={styles.title}>Notificações</h2>
          {list.isPending ? (
            <Spinner label="Carregando os avisos…" />
          ) : list.isError ? (
            <div role="alert" className={styles.empty}>
              <p>Não foi possível carregar os avisos.</p>
              <Button size="small" variant="secondary" onClick={() => void list.refetch()}>
                Tentar de novo
              </Button>
            </div>
          ) : list.data.results.length === 0 ? (
            <p className={styles.empty}>Nenhum aviso por enquanto.</p>
          ) : (
            <ul className={styles.list}>
              {list.data.results.map((item) => {
                const path = notificationPath(item.link, user.role);
                return (
                  <li key={item.id} className={item.read_at ? styles.item : styles.unread}>
                    <p className={styles.name}>
                      {path ? (
                        <Link to={path} onClick={() => setOpen(false)}>
                          {item.title}
                        </Link>
                      ) : (
                        item.title
                      )}
                    </p>
                    <p className={styles.message}>{item.message}</p>
                    <div className={styles.meta}>
                      <time dateTime={item.created_at}>{formatRelativeTime(item.created_at)}</time>
                      {!item.read_at && (
                        <button
                          type="button"
                          className={styles.read}
                          aria-label={`Marcar como lida: ${item.title}`}
                          disabled={markRead.isPending}
                          onClick={() =>
                            markRead.mutate(item.id, {
                              onError: () => notify.error('Não foi possível marcar como lida.'),
                            })
                          }
                        >
                          Marcar como lida
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
