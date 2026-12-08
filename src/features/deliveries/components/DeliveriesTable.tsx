import { cn } from '@/shared/lib/cn';
import {
  ACTION_LABEL,
  STATUS_NOTE,
  deliveryPath,
  deliveryStatus,
  isBlockedByTeam,
  rowKey,
} from '../lib/delivery-view';
import type { TeacherProjectRow } from '../types';
import { StatusBadge } from './StatusBadge';
import { ButtonLink, CourseLabel } from '@/shared/ui';
import styles from './DeliveriesTable.module.css';

interface DeliveriesTableProps {
  deliveries: TeacherProjectRow[];
  /** Total sem filtros, para o rodapé "Exibindo X de Y". */
  total: number;
}

/** Agrupa por projeto mantendo a ordem de chegada (a de prioridade). */
function byProject(rows: TeacherProjectRow[]) {
  const groups = new Map<number, TeacherProjectRow[]>();
  rows.forEach((row) => groups.set(row.project.id, [...(groups.get(row.project.id) ?? []), row]));
  return [...groups.values()].map((group) => group.sort((a, b) => a.stage.order - b.stage.order));
}

function Action({ row }: { row: TeacherProjectRow }) {
  const status = deliveryStatus(row);
  if (isBlockedByTeam(row)) {
    return (
      <span className={styles.meta}>
        {row.team_status === 'DISQUALIFIED' ? 'Equipe desclassificada' : 'Equipe desfeita'}
      </span>
    );
  }
  const label = ACTION_LABEL[status];
  if (!label) return <span className={styles.meta}>Sem entrega</span>;
  return (
    <ButtonLink
      to={deliveryPath(row)}
      size="small"
      variant={status === 'PENDING_EVALUATION' ? 'primary' : 'secondary'}
      className={styles.action}
    >
      {label}
      <span className="sr-only">
        : {row.project.title}, {row.stage.name}
      </span>
    </ButtonLink>
  );
}

/** Um bloco por projeto, com as etapas dentro. */
export function DeliveriesTable({ deliveries, total }: DeliveriesTableProps) {
  return (
    <div className={styles.list}>
      {byProject(deliveries).map((rows) => {
        const first = rows[0]!;
        const titleId = `delivery-project-${first.project.id}`;
        return (
          <article key={first.project.id} className={styles.project} aria-labelledby={titleId}>
            <h2 id={titleId} className={styles.title}>
              {first.project.title}
            </h2>
            <p className={styles.meta}>
              {first.team.name} · <CourseLabel name={first.challenge_course.name} />
            </p>
            <ul className={styles.stages}>
              {rows.map((row) => {
                const status = deliveryStatus(row);
                return (
                  <li
                    key={rowKey(row)}
                    className={cn(styles.stage, status === 'PENDING_EVALUATION' && styles.pending)}
                  >
                    <span>{row.stage.name}</span>
                    <StatusBadge status={status} />
                    <span className={styles.meta}>
                      {!isBlockedByTeam(row) && STATUS_NOTE[status]}
                    </span>
                    <Action row={row} />
                  </li>
                );
              })}
            </ul>
          </article>
        );
      })}
      <p className={styles.count}>
        Exibindo {deliveries.length} de {total} entregas • Projetos com avaliação pendente primeiro
      </p>
    </div>
  );
}
