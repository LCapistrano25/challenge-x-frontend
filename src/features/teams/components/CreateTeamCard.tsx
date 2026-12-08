import { useQuery } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { Button, Input, TextField, Textarea, notify, CourseLabel } from '@/shared/ui';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { fetchMyInvitableStudents } from '../api/teams.api';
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
import type { InvitableStudent, Team } from '../types';
import styles from './FindTeam.module.css';

const EMPTY: CreateTeamValues = { name: '', inviteEmails: '', students: [] };
const MIN_SEARCH = 3;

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
  const [search, setSearch] = useState('');
  const term = useDebouncedValue(search.trim());
  const ready = term.length >= MIN_SEARCH && !disabled;
  const found = useQuery({
    queryKey: ['me', 'invitable-students', term],
    queryFn: () => fetchMyInvitableStudents(term),
    enabled: ready,
  });
  const selected = values.students ?? [];
  const selectedIds = new Set(selected.map((student) => student.id));

  function addStudent(student: InvitableStudent) {
    update('students', [...selected, student]);
    if (errors.inviteEmails) setErrors((current) => ({ ...current, inviteEmails: undefined }));
  }

  function removeStudent(id: number) {
    update(
      'students',
      selected.filter((student) => student.id !== id),
    );
  }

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
          setErrors({ inviteEmails: describeTeamError(error, '') });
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
      <h2 id={titleId} className={styles.cardTitle}>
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
          <TextField
            label="Buscar colega pelo nome"
            type="search"
            autoComplete="off"
            value={search}
            hint={`Convide de ${minInvites} a ${maxInvites} colegas, pela busca ou por e-mail. Digite ao menos 3 letras.`}
            disabled={disabled}
            onChange={(event) => setSearch(event.target.value)}
          />
          {ready && found.isError && (
            <p role="alert" className={styles.fieldError}>
              {describeTeamError(found.error, 'Não foi possível buscar colegas.')}
            </p>
          )}
          {ready && found.data && (
            <ul aria-label="Colegas encontrados">
              {found.data.results.length === 0 && (
                <li className={styles.caption}>Nenhum colega disponível com esse nome.</li>
              )}
              {found.data.results
                .filter((student) => !selectedIds.has(student.id))
                .map((student) => (
                  <li key={student.id} className={styles.text}>
                    {student.name} · <CourseLabel name={student.course.name} />{' '}
                    <Button
                      size="small"
                      variant="secondary"
                      aria-label={`Adicionar ${student.name}`}
                      onClick={() => addStudent(student)}
                    >
                      Adicionar
                    </Button>
                  </li>
                ))}
            </ul>
          )}
          {selected.length > 0 && (
            <ul aria-label="Colegas convidados">
              {selected.map((student) => (
                <li key={student.id} className={styles.text}>
                  {student.name} · <CourseLabel name={student.course.name} />{' '}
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
        </div>

        <Textarea
          className={styles.field}
          label="Convites por e-mail institucional"
          placeholder="colega1@universidade.edu.br, colega2@universidade.edu.br"
          hint="Para quem você não achou pelo nome. Separe por vírgula ou quebra de linha."
          rows={2}
          value={values.inviteEmails}
          onChange={(event) => update('inviteEmails', event.target.value)}
          error={errors.inviteEmails}
          disabled={disabled}
        />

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
    </section>
  );
}
