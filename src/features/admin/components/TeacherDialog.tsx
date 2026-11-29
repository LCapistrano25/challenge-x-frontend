import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import type { CourseSummary } from '@/shared/types/api';
import { Alert, Button, Checkbox, ConfirmDialog, Modal, TextField, notify } from '@/shared/ui';
import {
  setTeacherStatus,
  updateTeacher,
  type Teacher,
  type TeacherUpdate,
} from '../api/teachers.api';
import { describeSetupError } from '../lib/errors';
import styles from './Admin.module.css';

/** Só o que mudou: nome e vínculos marcados (active=true) ou desmarcados (active=false). */
function toUpdate(teacher: Teacher, name: string, selected: Set<number>): TeacherUpdate {
  const before = new Set(teacher.courses.filter((l) => l.active).map((l) => l.course.id));
  const courses = [
    ...[...selected].filter((id) => !before.has(id)).map((id) => ({ course_id: id, active: true })),
    ...[...before]
      .filter((id) => !selected.has(id))
      .map((id) => ({ course_id: id, active: false })),
  ];
  return {
    ...(name !== teacher.name ? { name } : {}),
    ...(courses.length ? { courses } : {}),
  };
}

/** Edição do cadastro, dos vínculos com cursos e da situação de um professor. */
export function TeacherDialog({
  teacher,
  courses,
  onClose,
}: {
  teacher: Teacher;
  /** Cursos ativos que podem ser vinculados. */
  courses: CourseSummary[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(teacher.name);
  const [selected, setSelected] = useState(
    () => new Set(teacher.courses.filter((l) => l.active).map((l) => l.course.id)),
  );
  const [nameError, setNameError] = useState('');
  const [confirming, setConfirming] = useState(false);

  // Um curso desativado continua listado enquanto o professor tiver vínculo ativo com ele.
  const options = [
    ...courses,
    ...teacher.courses
      .filter((l) => l.active && !courses.some((c) => c.id === l.course.id))
      .map((l) => l.course),
  ];

  const done = (message: string) => {
    notify.success(message);
    void queryClient.invalidateQueries({ queryKey: ['admin', 'teachers'] });
    onClose();
  };
  const save = useMutation({
    mutationFn: (input: TeacherUpdate) => updateTeacher(teacher.user_id, input),
    onSuccess: () => done('Cadastro atualizado.'),
  });
  const status = useMutation({
    mutationFn: () => setTeacherStatus(teacher.user_id, !teacher.active),
    onSuccess: () => done(teacher.active ? 'Professor desativado.' : 'Professor ativado.'),
    onError: (error) => {
      setConfirming(false);
      notify.error(describeSetupError(error, 'Não foi possível alterar a situação.'));
    },
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setNameError('Informe o nome.');
      return;
    }
    setNameError('');
    const input = toUpdate(teacher, name.trim(), selected);
    if (Object.keys(input).length === 0) onClose();
    else save.mutate(input);
  }

  function toggle(id: number, checked: boolean) {
    const next = new Set(selected);
    if (checked) next.add(id);
    else next.delete(id);
    setSelected(next);
  }

  return (
    <>
      <Modal
        open
        onOpenChange={(open) => !open && onClose()}
        title="Editar professor e cursos"
        description={teacher.email}
        size="lg"
      >
        <form className={styles.stack} onSubmit={handleSubmit} noValidate>
          {save.isError && (
            <Alert tone="danger" title="Não foi possível salvar o cadastro.">
              {describeSetupError(save.error, 'Tente novamente em instantes.')}
            </Alert>
          )}
          <TextField
            label="Nome *"
            value={name}
            maxLength={150}
            onChange={(e) => setName(e.target.value)}
            error={nameError}
          />
          <fieldset className={styles.checkGrid}>
            <legend className={styles.muted}>Cursos vinculados</legend>
            {options.map((course) => (
              <Checkbox
                key={course.id}
                label={course.name}
                checked={selected.has(course.id)}
                onChange={(e) => toggle(course.id, e.target.checked)}
              />
            ))}
          </fieldset>
          <div className={styles.actions}>
            <Button
              type="button"
              variant={teacher.active ? 'danger' : 'secondary'}
              onClick={() => setConfirming(true)}
            >
              {teacher.active ? 'Desativar' : 'Ativar'}
            </Button>
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" loading={save.isPending}>
              Salvar
            </Button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`${teacher.active ? 'Desativar' : 'Ativar'} ${teacher.name}?`}
        description={
          teacher.active
            ? 'O professor perde o acesso imediatamente. O cadastro e o histórico são preservados.'
            : 'O professor volta a acessar a plataforma.'
        }
        confirmLabel={teacher.active ? 'Desativar' : 'Ativar'}
        tone={teacher.active ? 'danger' : 'primary'}
        loading={status.isPending}
        onConfirm={() => status.mutate()}
      />
    </>
  );
}
