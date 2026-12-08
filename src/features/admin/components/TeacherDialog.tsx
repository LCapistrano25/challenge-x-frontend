import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import type { CourseSummary } from '@/shared/types/api';
import {
  Alert,
  Button,
  Checkbox,
  ConfirmDialog,
  Modal,
  TextField,
  notify,
  CourseLabel,
} from '@/shared/ui';
import {
  fetchCourseCoordinator,
  setTeacherStatus,
  updateTeacher,
  type Teacher,
  type TeacherUpdate,
} from '../api/teachers.api';
import { describeSetupError } from '../lib/errors';
import styles from './Admin.module.css';

const linkedCourses = (teacher: Teacher) =>
  new Set(teacher.courses.filter((l) => l.active).map((l) => l.course.id));

const coordinatedCourses = (teacher: Teacher) =>
  new Set(teacher.courses.filter((l) => l.active && l.is_coordinator).map((l) => l.course.id));

/** Só o que mudou: nome, vínculos marcados ou desmarcados e a marca de coordenador. */
function toUpdate(
  teacher: Teacher,
  name: string,
  selected: Set<number>,
  coordinated: Set<number>,
): TeacherUpdate {
  const before = linkedCourses(teacher);
  const wasCoordinator = coordinatedCourses(teacher);
  const courses = [...new Set([...selected, ...before])].flatMap((id) => {
    const active = selected.has(id);
    // Desvincular já tira a marca na API.
    const markChanged = active && coordinated.has(id) !== wasCoordinator.has(id);
    if (active === before.has(id) && !markChanged) return [];
    return [
      { course_id: id, active, ...(markChanged ? { is_coordinator: coordinated.has(id) } : {}) },
    ];
  });
  return {
    ...(name !== teacher.name ? { name } : {}),
    ...(courses.length ? { courses } : {}),
  };
}

function toggled(set: Set<number>, id: number, checked: boolean) {
  const next = new Set(set);
  if (checked) next.add(id);
  else next.delete(id);
  return next;
}

/** Quem perde a marca ao salvar; nada quando o curso não tem outro coordenador. */
function ReplacedCoordinator({
  id,
  courseId,
  teacherId,
}: {
  id: string;
  courseId: number;
  teacherId: string;
}) {
  const { data, isPending, isError } = useQuery({
    queryKey: ['admin', 'teachers', 'coordinator', courseId],
    queryFn: () => fetchCourseCoordinator(courseId),
  });
  const message = isPending
    ? 'Conferindo o coordenador atual…'
    : isError
      ? 'Não foi possível conferir o coordenador atual. Salvar substitui quem houver.'
      : data && data.user_id !== teacherId
        ? `Substitui ${data.name} como coordenador do curso.`
        : null;
  return (
    message && (
      <p id={id} className={styles.muted} aria-live="polite">
        {message}
      </p>
    )
  );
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
  const [selected, setSelected] = useState(() => linkedCourses(teacher));
  const [coordinated, setCoordinated] = useState(() => coordinatedCourses(teacher));
  const baseId = useId();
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
    const input = toUpdate(teacher, name.trim(), selected, coordinated);
    if (Object.keys(input).length === 0) onClose();
    else save.mutate(input);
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
            {options.map((course) => {
              const linked = selected.has(course.id);
              const coordinator = linked && coordinated.has(course.id);
              const replaces = coordinator && !coordinatedCourses(teacher).has(course.id);
              const warningId = `${baseId}-${course.id}-warning`;
              return (
                <div key={course.id} role="group" aria-label={course.name}>
                  <Checkbox
                    label={<CourseLabel name={course.name} />}
                    checked={linked}
                    onChange={(e) => setSelected(toggled(selected, course.id, e.target.checked))}
                  />
                  <div className={styles.coordinator}>
                    <Checkbox
                      label="Coordenador"
                      checked={coordinator}
                      disabled={!linked}
                      aria-describedby={replaces ? warningId : undefined}
                      onChange={(e) =>
                        setCoordinated(toggled(coordinated, course.id, e.target.checked))
                      }
                    />
                    {replaces && (
                      <ReplacedCoordinator
                        id={warningId}
                        courseId={course.id}
                        teacherId={teacher.user_id}
                      />
                    )}
                  </div>
                </div>
              );
            })}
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
