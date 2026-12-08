import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Avatar, Button, Input, notify, CourseLabel } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';
import { getApiError } from '@/shared/lib/api-error';
import { useCreateTeam } from '../hooks/useTeamFormation';
import {
  DEFAULT_MAX_MEMBERS,
  TEAM_NAME_MAX,
  TEAM_NAME_MIN,
  describeTeamError,
  toTeamCreate,
  validateCreateTeam,
  type CreateTeamErrors,
  type CreateTeamValues,
} from '../lib/team-formation';
import type { Team } from '../types';
import { SearchStudentsDialog } from './SearchStudentsDialog';
import styles from './FindTeam.module.css';

const EMPTY: CreateTeamValues = { name: '', students: [] };

export interface CreateTeamCardProps {
  /** Nome do aluno logado (vira líder da equipe). */
  studentName?: string;
  maxMembers?: number | null;
  minMembers?: number | null;
  /** Bloqueia o envio (ex.: prazo encerrado ou aluno já em equipe). */
  disabled?: boolean;
  onCreated?: (team: Team) => void;
}

/** Figma: "Criar uma equipe" (551:11893). POST /api/teams — o criador vira líder. */
export function CreateTeamCard({
  studentName,
  maxMembers,
  minMembers,
  disabled = false,
  onCreated,
}: CreateTeamCardProps) {
  const [values, setValues] = useState<CreateTeamValues>(EMPTY);
  const [errors, setErrors] = useState<CreateTeamErrors>({});
  const createTeam = useCreateTeam();
  const titleId = useId();
  const nameId = useId();
  const limit = maxMembers ?? DEFAULT_MAX_MEMBERS;
  const minInvites = Math.max(1, (minMembers ?? 2) - 1);
  const maxInvites = Math.max(1, limit - 1);
  const studentsId = useId();
  const [searching, setSearching] = useState(false);
  const searchButton = useRef<HTMLButtonElement | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const selected = values.students;

  function removeStudent(id: number) {
    update(
      'students',
      selected.filter((student) => student.id !== id),
    );
    searchButton.current?.focus();
  }

  function closeSearch() {
    setSearching(false);
    // O Modal não tem gatilho do Radix: o foco volta depois que a armadilha de foco sai.
    setTimeout(() => searchButton.current?.focus());
  }

  const [focusTitle, setFocusTitle] = useState(false);

  // Bloqueado com o popup aberto (prazo fechou, aluno ganhou equipe): fecha de vez, sem reabrir ao desbloquear.
  if (disabled && searching) {
    setSearching(false);
    setFocusTitle(true);
  }

  useEffect(() => {
    if (!focusTitle) return;
    // O botão "Buscar colegas" fica desabilitado: o foco vai ao título, depois do foco devolvido pelo Radix.
    const id = setTimeout(() => {
      setFocusTitle(false);
      title.current?.focus();
    });
    return () => clearTimeout(id);
  }, [focusTitle]);

  function update<K extends keyof CreateTeamValues>(key: K, value: CreateTeamValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || createTeam.isPending) return;

    const found = validateCreateTeam(values, limit, minMembers ?? undefined);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    createTeam.mutate(toTeamCreate(values), {
      onSuccess: (team) => {
        notify.success(`Equipe ${team.name} criada. Você é o líder.`);
        setValues(EMPTY);
        onCreated?.(team);
      },
      onError: (error) => {
        const code = getApiError(error)?.code;
        if (code === 'team_name_taken') {
          setErrors({ name: describeTeamError(error, '') });
          return;
        }
        if (code === 'team_invitations_required') {
          setErrors({ students: describeTeamError(error, '') });
          return;
        }
        notify.error(describeTeamError(error, 'Não foi possível criar a equipe. Tente de novo.'));
      },
    });
  }

  return (
    <section
      id="criar-equipe"
      className={`${styles.card} ${styles.anchor}`}
      aria-labelledby={titleId}
    >
      <h2 id={titleId} ref={title} tabIndex={-1} className={styles.cardTitle}>
        Criar uma equipe
      </h2>
      <p className={styles.text}>
        Reúna até {limit} estudantes de diferentes áreas para desenvolver uma solução.
      </p>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={styles.field}>
          <label htmlFor={nameId} className={styles.label}>
            Nome da equipe *
          </label>
          <Input
            id={nameId}
            inputSize="large"
            placeholder="Digite um nome para a equipe"
            value={values.name}
            maxLength={TEAM_NAME_MAX}
            onChange={(event) => update('name', event.target.value)}
            invalid={Boolean(errors.name)}
            aria-describedby={`${nameId}-hint`}
            aria-required="true"
            disabled={disabled}
          />
          {errors.name ? (
            <p id={`${nameId}-hint`} role="alert" className={styles.fieldError}>
              {errors.name}
            </p>
          ) : (
            <p id={`${nameId}-hint`} className={styles.caption}>
              Entre {TEAM_NAME_MIN} e {TEAM_NAME_MAX} caracteres. O nome será público.
            </p>
          )}
        </div>

        <div className={styles.field}>
          <div className={styles.invitedHeader}>
            <span id={`${studentsId}-label`} className={styles.label}>
              Colegas convidados
            </span>
            <span className={styles.caption}>
              {selected.length} de {maxInvites}
            </span>
          </div>
          {selected.length > 0 && (
            <ul className={styles.people} aria-labelledby={`${studentsId}-label`}>
              {selected.map((student) => (
                <li key={student.id} className={styles.personRow}>
                  <Avatar name={student.name} />
                  <span className={styles.personText}>
                    <span className={styles.personName}>{student.name}</span>
                    <CourseLabel name={student.course.name} className={styles.personMeta} />
                  </span>
                  <Button
                    size="small"
                    variant="ghost"
                    aria-label={`Remover ${student.name}`}
                    disabled={disabled}
                    onClick={() => removeStudent(student.id)}
                  >
                    Remover
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <Button
            variant="secondary"
            className={styles.action}
            aria-describedby={errors.students ? `${studentsId}-error` : `${studentsId}-hint`}
            disabled={disabled}
            onClick={(event) => {
              searchButton.current = event.currentTarget;
              setSearching(true);
            }}
          >
            Buscar colegas
          </Button>
          {errors.students && (
            <p id={`${studentsId}-error`} role="alert" className={styles.fieldError}>
              {errors.students}
            </p>
          )}
          <p id={`${studentsId}-hint`} className={styles.caption}>
            Convide de {minInvites} a {maxInvites} colegas.
          </p>
        </div>

        <p className={styles.text}>
          {studentName ? `Seu perfil: ${studentName}. ` : ''}Você será o líder da nova equipe.
        </p>

        <Button
          type="submit"
          size="large"
          className={cn(styles.action, styles.fullWidth)}
          loading={createTeam.isPending}
          disabled={disabled}
        >
          Criar equipe
        </Button>
      </form>

      {searching && (
        <SearchStudentsDialog
          selected={selected}
          maxInvites={maxInvites}
          onAdd={(student) => update('students', [...selected, student])}
          onClose={closeSearch}
        />
      )}
    </section>
  );
}
