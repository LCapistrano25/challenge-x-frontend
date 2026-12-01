import { Link } from 'react-router-dom';
import { cn } from '@/shared/lib/cn';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui';
import {
  ACTION_LABEL,
  STATUS_NOTE,
  deliveryPath,
  deliveryStatus,
  rowKey,
} from '../lib/delivery-view';
import type { TeacherProjectRow } from '../types';
import { StatusBadge } from './StatusBadge';
import styles from './DeliveriesTable.module.css';

interface DeliveriesTableProps {
  deliveries: TeacherProjectRow[];
  /** Total sem filtros, para o rodapé "Exibindo X de Y". */
  total: number;
}

export function DeliveriesTable({ deliveries, total }: DeliveriesTableProps) {
  return (
    <div>
      <Table caption="Entregas dos projetos dos seus cursos" className={styles.tableWrap}>
        <TableHead>
          <TableRow>
            <TableHeader>Projeto / equipe</TableHeader>
            <TableHeader>Curso</TableHeader>
            <TableHeader>Etapa</TableHeader>
            <TableHeader>Status da entrega</TableHeader>
            <TableHeader>Ação</TableHeader>
          </TableRow>
        </TableHead>
        <TableBody>
          {deliveries.map((row) => {
            const status = deliveryStatus(row);
            const action = ACTION_LABEL[status];
            const blocked =
              status === 'PENDING_EVALUATION' && row.team_status !== 'ACTIVE'
                ? row.team_status
                : undefined;
            return (
              <TableRow
                key={rowKey(row)}
                className={cn(status === 'PENDING_EVALUATION' && styles.pending)}
              >
                <TableCell>
                  <span className={styles.primary}>{row.project.title}</span>
                  <span className={styles.meta}>{row.team.name}</span>
                </TableCell>
                <TableCell>{row.challenge_course.name}</TableCell>
                <TableCell>
                  <span className={styles.primary}>Etapa {row.stage.order}</span>
                  <span className={styles.meta}>{row.stage.name}</span>
                </TableCell>
                <TableCell>
                  <StatusBadge status={status} />
                  <span className={styles.meta}>{STATUS_NOTE[status]}</span>
                </TableCell>
                <TableCell>
                  {blocked ? (
                    <span className={styles.meta}>
                      {blocked === 'DISQUALIFIED' ? 'Equipe desclassificada' : 'Equipe desfeita'}
                    </span>
                  ) : action ? (
                    <Link to={deliveryPath(row)} className={styles.action}>
                      {action}
                      <span className="sr-only">
                        : {row.project.title}, etapa {row.stage.order}
                      </span>
                    </Link>
                  ) : (
                    <span className={styles.meta}>Sem entrega</span>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <p className={styles.count}>
        Exibindo {deliveries.length} de {total} projetos • Ordenados por prioridade de avaliação
      </p>
    </div>
  );
}
