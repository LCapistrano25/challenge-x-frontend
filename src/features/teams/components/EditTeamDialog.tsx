import { useId, useState, type FormEvent } from 'react';
import { useCourses } from '@/features/public-panel';
import { Button, Checkbox, CourseLabel, Input, LoadError, Modal, notify } from '@/shared/ui';
import { getApiError } from '@/shared/lib/api-error';
import { useUpdateTeam } from '../hooks/useMyTeam';
import {
  describeMyTeamError,
  validateEditTeam,
  type EditTeamErrors,
  type EditTeamValues,
} from '../lib/my-team';
import { TEAM_NAME_MAX } from '../lib/team-formation';
import type { Team } from '../types';
import styles from './MyTeam.module.css';

export interface EditTeamDialogProps {
  team: Team;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** "Editar informações": nome da equipe (PATCH /api/teams/{id}). */
export function EditTeamDialog({ team, open, onOpenChange }: EditTeamDialogProps) {
  const formId = useId();
  const nameId = useId();
  const wantedIds = team.wanted_courses.map((course) => course.id);
  const [values, setValues] = useState<EditTeamValues>({ name: team.name });
  // A API recebe sempre a lista completa de cursos procurados (omitida, manteria os atuais).
  const [wanted, setWanted] = useState(wantedIds);
  const [errors, setErrors] = useState<EditTeamErrors>({});
  const update = useUpdateTeam(team.id);
  const courses = useCourses();

  // Reinicia nome e cursos a partir da equipe ao abrir e quando a equipe recarregada muda de
  // conteúdo; recarga igual não apaga o que a pessoa digitou (padrão "ajustar estado no render").
  const syncKey = `${open}|${team.name}|${wantedIds.join(',')}`;
  const [seenKey, setSeenKey] = useState(syncKey);
  if (seenKey !== syncKey) {
    setSeenKey(syncKey);
    setValues({ name: team.name });
    setWanted(wantedIds);
    setErrors({});
  }

  function handleOpenChange(next: boolean) {
    setErrors({});
    onOpenChange(next);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validateEditTeam(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    update.mutate(
      { name: values.name.trim(), wanted_course_ids: wanted },
      {
        onSuccess: () => {
          notify.success('Informações da equipe atualizadas.');
          onOpenChange(false);
        },
        onError: (error) => {
          if (getApiError(error)?.code === 'team_name_taken') {
            setErrors({ name: describeMyTeamError(error, '') });
            return;
          }
          notify.error(describeMyTeamError(error, 'Não foi possível salvar as alterações.'));
        },
      },
    );
  }

  return (
    <Modal
      open={open}
      onOpenChange={handleOpenChange}
      title="Editar informações"
      description="O nome e os cursos procurados aparecem para outros estudantes."
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => handleOpenChange(false)}
            disabled={update.isPending}
          >
            Cancelar
          </Button>
          <Button type="submit" form={formId} loading={update.isPending}>
            Salvar alterações
          </Button>
        </>
      }
    >
      <form id={formId} className={styles.dialogBody} onSubmit={handleSubmit} noValidate>
        <div className={styles.field}>
          <label htmlFor={nameId} className={styles.label}>
            Nome da equipe *
          </label>
          <Input
            id={nameId}
            inputSize="large"
            value={values.name}
            maxLength={TEAM_NAME_MAX}
            onChange={(event) => setValues((v) => ({ ...v, name: event.target.value }))}
            invalid={Boolean(errors.name)}
            aria-required="true"
            aria-describedby={errors.name ? `${nameId}-error` : undefined}
          />
          {errors.name && (
            <p id={`${nameId}-error`} role="alert" className={styles.fieldError}>
              {errors.name}
            </p>
          )}
        </div>

        <fieldset className={styles.courses}>
          <legend className={styles.label}>Cursos que a equipe procura</legend>
          {courses.isLoading && <p className={styles.text}>Carregando cursos…</p>}
          {courses.isError && <LoadError what="os cursos" onRetry={() => void courses.refetch()} />}
          {courses.data?.length === 0 && <p className={styles.text}>Nenhum curso cadastrado.</p>}
          {courses.data?.map((course) => (
            <Checkbox
              key={course.id}
              label={<CourseLabel name={course.name} />}
              checked={wanted.includes(course.id)}
              onChange={(event) =>
                setWanted((ids) =>
                  event.target.checked ? [...ids, course.id] : ids.filter((id) => id !== course.id),
                )
              }
            />
          ))}
        </fieldset>
      </form>
    </Modal>
  );
}
