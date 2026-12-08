import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { getApiError } from '@/shared/lib/api-error';
import { Button, Modal, Select, TextField, notify, CourseLabel } from '@/shared/ui';
import { createCourse, deleteCourse, fetchAllCourses, updateCourse } from '../api/catalog.api';
import { describeSetupError } from '../lib/errors';
import type { AdminCourse } from '../types';
import { CatalogSection } from './CatalogSection';
import styles from './Admin.module.css';

const TERM_OPTIONS = [
  { value: '8', label: '8 períodos' },
  { value: '10', label: '10 períodos' },
];

/** Cursos de graduação (RF47). */
export function CoursesSection() {
  return (
    <CatalogSection<AdminCourse>
      title="Cursos"
      description="Cursos disponíveis para alunos, professores e desafios."
      newLabel="Novo curso"
      emptyTitle="Cadastre o primeiro curso"
      queryKey={['admin', 'courses', 'catalog']}
      fetchItems={fetchAllCourses}
      setActive={(course, active) => updateCourse(course.id, { active })}
      remove={(course) => deleteCourse(course.id)}
      nameOf={(course) => course.name}
      columns={[
        { header: 'Curso', cell: (course) => <CourseLabel name={course.name} /> },
        { header: 'Períodos', cell: (course) => course.term_count },
      ]}
      dialog={(course, onClose) => <CourseDialog course={course} onClose={onClose} />}
    />
  );
}

function CourseDialog({ course, onClose }: { course: AdminCourse | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(course?.name ?? '');
  const [terms, setTerms] = useState(String(course?.term_count ?? 8));
  const [error, setError] = useState('');

  const save = useMutation({
    mutationFn: () => {
      const input = { name: name.trim(), term_count: Number(terms) };
      return course ? updateCourse(course.id, input) : createCourse(input);
    },
    onSuccess: () => {
      notify.success(course ? 'Curso atualizado.' : 'Curso cadastrado.');
      void queryClient.invalidateQueries();
      onClose();
    },
    onError: (failure) => {
      if (getApiError(failure)?.code === 'course_name_taken') {
        setError('Já existe curso com este nome.');
        return;
      }
      setError(describeSetupError(failure, 'Não foi possível salvar o curso.'));
    },
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError('Informe o nome do curso.');
      return;
    }
    setError('');
    save.mutate();
  }

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={course ? 'Editar curso' : 'Novo curso'}
    >
      <form className={styles.stack} onSubmit={handleSubmit} noValidate>
        <TextField
          label="Nome *"
          value={name}
          maxLength={150}
          error={error || undefined}
          onChange={(event) => setName(event.target.value)}
        />
        <Select
          label="Períodos"
          value={terms}
          options={TERM_OPTIONS}
          onChange={(event) => setTerms(event.target.value)}
        />
        <div className={styles.dialogActions}>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" loading={save.isPending}>
            Salvar
          </Button>
        </div>
      </form>
    </Modal>
  );
}
