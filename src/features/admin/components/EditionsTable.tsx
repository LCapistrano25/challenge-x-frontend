import { Link } from 'react-router-dom';
import { Badge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui';
import type { Edition } from '../api/editions.api';
import { EDITION_STATUS_LABEL, EDITION_STATUS_TONE, editionName } from '../lib/editions';
import styles from './Admin.module.css';

export function EditionsTable({ editions }: { editions: Edition[] }) {
  const sorted = [...editions].sort((a, b) => b.year - a.year || b.semester - a.semester);
  return (
    <div className={styles.tableWrap}>
      <Table>
        <TableHead>
          <TableRow>
            <TableHeader>Edição</TableHeader>
            <TableHeader>Ano/semestre</TableHeader>
            <TableHeader>Integrantes por equipe</TableHeader>
            <TableHeader>Status</TableHeader>
          </TableRow>
        </TableHead>
        <TableBody>
          {sorted.map((e) => (
            <TableRow key={e.id}>
              <TableCell>
                <Link className="link" to={`/admin/edicoes/${e.id}`}>
                  {editionName(e)}
                </Link>
              </TableCell>
              <TableCell>
                {e.year}/{e.semester}
              </TableCell>
              <TableCell>
                {e.min_members} a {e.max_members} integrantes
              </TableCell>
              <TableCell>
                <Badge tone={EDITION_STATUS_TONE[e.status]}>{EDITION_STATUS_LABEL[e.status]}</Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
