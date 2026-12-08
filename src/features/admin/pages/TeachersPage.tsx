import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Fragment, useState } from 'react';
import { cn } from '@/shared/lib/cn';
import { usePageHeader } from '@/shared/lib/page-header';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import {
  EmptyState,
  LoadError,
  Pagination,
  Select,
  Spinner,
  TextField,
  CourseLabel,
} from '@/shared/ui';
import { fetchCourses } from '../api/editions.api';
import { fetchTeachers, type Teacher } from '../api/teachers.api';
import { Pill } from '../components/setup/RegistryParts';
import { SetupCard, SetupContext } from '../components/setup/SetupParts';
import styles from '../components/setup/Setup.module.css';
import { TeacherDialog } from '../components/TeacherDialog';

const PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  { value: '', label: 'Todos os status' },
  { value: 'true', label: 'Ativos' },
  { value: 'false', label: 'Inativos' },
];

/** Cursos ativos do professor, cada um com o ícone, separados por vírgula. */
function TeacherCourses({ teacher }: { teacher: Teacher }) {
  const names = teacher.courses.filter((link) => link.active).map((link) => link.course.name);
  if (names.length === 0) return '—';
  return names.map((name, index) => (
    <Fragment key={name}>
      {index > 0 && ', '}
      <CourseLabel name={name} />
    </Fragment>
  ));
}

/** /admin/professores — Figma: "Professores - listagem" e "Professores - editar e vincular cursos". */
export function TeachersPage() {
  usePageHeader('Professores', undefined, { eyebrow: 'ADMINISTRAÇÃO / PROFESSORES' });
  const [search, setSearch] = useState('');
  const [courseId, setCourseId] = useState('');
  const [active, setActive] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Teacher | null>(null);
  const term = useDebouncedValue(search.trim());

  const params = {
    page,
    page_size: PAGE_SIZE,
    ...(term ? { search: term } : {}),
    ...(courseId ? { course_id: Number(courseId) } : {}),
    ...(active ? { active: active === 'true' } : {}),
  };
  const teachers = useQuery({
    queryKey: ['admin', 'teachers', params],
    queryFn: () => fetchTeachers(params),
    placeholderData: keepPreviousData,
  });
  const courses = useQuery({ queryKey: ['courses'], queryFn: fetchCourses });

  // Filtro novo volta para a primeira página.
  const filter = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };

  const results = teachers.data?.results ?? [];
  const count = teachers.data?.count ?? 0;

  let content;
  if (teachers.isPending) {
    content = (
      <div className={styles.state}>
        <Spinner label="Carregando os professores…" />
      </div>
    );
  } else if (teachers.isError) {
    content = <LoadError what="os professores" onRetry={() => void teachers.refetch()} />;
  } else if (results.length === 0) {
    content = (
      <EmptyState
        title="Nenhum professor encontrado"
        description="Ajuste a busca ou os filtros selecionados."
      />
    );
  } else {
    content = (
      <div>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Nome</th>
                <th scope="col">Contato institucional</th>
                <th scope="col">Cursos</th>
                <th scope="col">Status</th>
                <th scope="col">Ações</th>
              </tr>
            </thead>
            <tbody>
              {results.map((teacher) => (
                <tr key={teacher.user_id}>
                  <td>{teacher.name}</td>
                  <td>{teacher.email}</td>
                  <td>
                    <TeacherCourses teacher={teacher} />
                  </td>
                  <td>
                    <Pill tone={teacher.active ? 'success' : 'muted'}>
                      {teacher.active ? 'Ativo' : 'Inativo'}
                    </Pill>
                  </td>
                  <td>
                    <button
                      type="button"
                      className={styles.link}
                      // Sem o catálogo, salvar a edição poderia esconder cursos disponíveis.
                      disabled={!courses.data}
                      onClick={() => setEditing(teacher)}
                      aria-label={`Editar vínculos de ${teacher.name}`}
                    >
                      Editar vínculos
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className={styles.tableFooter}>
          <span>
            {(page - 1) * PAGE_SIZE + 1}–{(page - 1) * PAGE_SIZE + results.length} de {count}{' '}
            {count === 1 ? 'professor' : 'professores'}
          </span>
          <Pagination page={page} pageCount={Math.ceil(count / PAGE_SIZE)} onPageChange={setPage} />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <SetupContext
        crumbs={[{ label: 'Início', to: '/admin' }, { label: 'Professores' }]}
        description="Consulte os responsáveis acadêmicos e mantenha seus vínculos com os cursos."
      />
      <SetupCard title="Corpo docente">
        <div className={cn(styles.filters, styles.filtersThree)}>
          <TextField
            label="Buscar"
            type="search"
            placeholder="Buscar nome ou e-mail"
            value={search}
            onChange={(e) => filter(setSearch)(e.target.value)}
          />
          <Select
            label="Filtrar por curso"
            value={courseId}
            options={[
              { value: '', label: 'Todos os cursos' },
              ...(courses.data ?? []).map((c) => ({ value: String(c.id), label: c.name })),
            ]}
            onChange={(e) => filter(setCourseId)(e.target.value)}
          />
          <Select
            label="Filtrar por status"
            value={active}
            options={STATUS_OPTIONS}
            onChange={(e) => filter(setActive)(e.target.value)}
          />
        </div>
        {courses.isError && <LoadError what="os cursos" onRetry={() => void courses.refetch()} />}
        {content}
      </SetupCard>

      {editing && courses.data && (
        <TeacherDialog teacher={editing} courses={courses.data} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}
