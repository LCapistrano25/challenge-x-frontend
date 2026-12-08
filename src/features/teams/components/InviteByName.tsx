import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button, TextField, notify, CourseLabel } from '@/shared/ui';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { fetchInvitableStudents } from '../api/my-team.api';
import { teamKey, useCreateInvitation } from '../hooks/useMyTeam';
import { describeInviteError, describeMyTeamError, withMessage } from '../lib/my-team';
import { retryUnlessThrottled } from '../lib/team-formation';
import styles from './MyTeam.module.css';

const MIN_SEARCH = 3;

/** Busca por nome (RF22): o convite vai com o identificador do estudante. */
export function InviteByName({ teamId, message = '' }: { teamId: number; message?: string }) {
  const [search, setSearch] = useState('');
  const term = useDebouncedValue(search.trim());
  const ready = term.length >= MIN_SEARCH;
  const students = useQuery({
    queryKey: [...teamKey(teamId), 'invitable-students', term],
    queryFn: () => fetchInvitableStudents(teamId, term),
    enabled: ready,
    retry: retryUnlessThrottled,
  });
  const invite = useCreateInvitation(teamId);

  return (
    <div className={styles.form}>
      <TextField
        label="Buscar estudante pelo nome"
        type="search"
        autoComplete="off"
        value={search}
        hint="Digite ao menos 3 letras."
        onChange={(event) => {
          setSearch(event.target.value);
          invite.reset();
        }}
      />
      {ready && students.isError && (
        <p role="alert" className={styles.fieldError}>
          {describeMyTeamError(students.error, 'Não foi possível buscar estudantes.')}
        </p>
      )}
      {invite.isError && (
        <p role="alert" className={styles.fieldError}>
          {describeInviteError(invite.error)}
        </p>
      )}
      {ready && students.data && (
        <>
          {students.data.results.length === 0 ? (
            <p className={styles.caption} role="status">
              Nenhum estudante disponível com esse nome.
            </p>
          ) : (
            <ul aria-label="Estudantes encontrados">
              {students.data.results.map((student) => (
                <li key={student.id} className={styles.row}>
                  <div className={styles.code}>
                    <span>{student.name}</span>
                    <span className={styles.caption}>
                      <CourseLabel name={student.course.name} />
                    </span>
                  </div>
                  <Button
                    size="small"
                    variant="secondary"
                    aria-label={`Convidar ${student.name}`}
                    disabled={invite.isPending}
                    onClick={() =>
                      invite.mutate(
                        { student_id: student.id, ...withMessage(message) },
                        {
                          onSuccess: () => notify.success(`Convite enviado para ${student.name}.`),
                        },
                      )
                    }
                  >
                    Convidar
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {students.data.next && (
            <p className={styles.caption}>Há mais resultados: digite mais letras do nome.</p>
          )}
        </>
      )}
    </div>
  );
}
