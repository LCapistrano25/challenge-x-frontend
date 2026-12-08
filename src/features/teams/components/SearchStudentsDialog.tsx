import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Avatar, Button, CourseLabel, Modal, TextField } from '@/shared/ui';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { fetchMyInvitableStudents } from '../api/teams.api';
import { describeTeamError, retryUnlessThrottled } from '../lib/team-formation';
import type { InvitableStudent } from '../types';
import styles from './FindTeam.module.css';

const MIN_SEARCH = 3;

export interface SearchStudentsDialogProps {
  selected: InvitableStudent[];
  maxInvites: number;
  onAdd: (student: InvitableStudent) => void;
  onClose: () => void;
}

/** Popup "Buscar colegas" do criar equipe: GET /api/me/invitable-students (#399). */
export function SearchStudentsDialog({
  selected,
  maxInvites,
  onAdd,
  onClose,
}: SearchStudentsDialogProps) {
  const [search, setSearch] = useState('');
  const term = useDebouncedValue(search.trim());
  const ready = term.length >= MIN_SEARCH;
  const found = useQuery({
    queryKey: ['me', 'invitable-students', term],
    queryFn: () => fetchMyInvitableStudents(term),
    enabled: ready,
    retry: retryUnlessThrottled,
  });
  const selectedIds = new Set(selected.map((student) => student.id));
  const full = selected.length >= maxInvites;

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title="Buscar colegas"
      footer={
        <>
          <span className={styles.dialogCount} role="status">
            {selected.length} de {maxInvites} escolhidos
          </span>
          <Button onClick={onClose}>Concluir</Button>
        </>
      }
    >
      <div className={styles.field}>
        <TextField
          label="Nome do colega"
          type="search"
          // Foco inicial no campo, não no X: o Radix mantém o foco que já está dentro do popup.
          autoFocus
          autoComplete="off"
          value={search}
          hint="Digite ao menos 3 letras. Aparecem só estudantes sem equipe."
          onChange={(event) => setSearch(event.target.value)}
        />
        {full && (
          <p className={styles.caption} role="status">
            Você já escolheu o máximo de colegas.
          </p>
        )}
        {ready && found.isLoading && (
          <p className={styles.caption} role="status">
            Buscando…
          </p>
        )}
        {ready && found.isError && (
          <p role="alert" className={styles.fieldError}>
            {describeTeamError(found.error, 'Não foi possível buscar colegas.')}
          </p>
        )}
        {ready && found.data && (
          <>
            {found.data.results.length === 0 ? (
              <p className={styles.caption} role="status">
                Nenhum colega disponível com esse nome.
              </p>
            ) : (
              <ul className={styles.people} aria-label="Colegas encontrados">
                {found.data.results.map((student) => (
                  <li key={student.id} className={styles.personRow}>
                    <Avatar name={student.name} />
                    <span className={styles.personText}>
                      <span className={styles.personName}>{student.name}</span>
                      <CourseLabel name={student.course.name} className={styles.personMeta} />
                    </span>
                    {selectedIds.has(student.id) ? (
                      <span className={styles.caption}>Na lista</span>
                    ) : (
                      <Button
                        size="small"
                        variant="secondary"
                        aria-label={`Adicionar ${student.name}`}
                        disabled={full}
                        onClick={() => onAdd(student)}
                      >
                        Adicionar
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {found.data.next && (
              <p className={styles.caption}>Há mais resultados: digite mais letras do nome.</p>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
