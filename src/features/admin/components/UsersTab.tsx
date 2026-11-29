import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import {
  LoadError,
  Badge,
  Button,
  EmptyState,
  Pagination,
  Select,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TextField,
} from '@/shared/ui';
import {
  fetchAdminUsers,
  fetchCourseOptions,
  type AdminUser,
  type AdminUserKind,
} from '../api/users.api';
import { apiMessage } from '../lib/api-message';
import { adminUsersKey } from '../lib/query-keys';
import { UserDialog } from './UserDialog';
import styles from './AdminOps.module.css';

const PAGE_SIZE = 20;

const ACTIVE_OPTIONS = [
  { value: '', label: 'Todos os status' },
  { value: 'true', label: 'Ativos' },
  { value: 'false', label: 'Inativos' },
];

const EXTRA_COLUMN: Record<AdminUserKind, string> = {
  students: 'Curso',
  teachers: 'Cursos',
  'external-evaluators': 'Instituição',
};

const SEARCH_HINT: Record<AdminUserKind, string> = {
  students: 'Nome, e-mail ou matrícula',
  teachers: 'Nome ou e-mail',
  'external-evaluators': 'Nome ou e-mail',
};

function extraCell(user: AdminUser) {
  if ('course' in user) return `${user.course.name} · ${user.term}º período`;
  if ('courses' in user) return user.courses.map((link) => link.course.name).join(', ') || '—';
  return user.institution ?? '—';
}

/** Lista de um perfil (GET /api/admin/{kind}) com busca, filtros, paginação e detalhe. */
export function UsersTab({ kind }: { kind: AdminUserKind }) {
  const [search, setSearch] = useState('');
  const [active, setActive] = useState('');
  const [courseId, setCourseId] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<number | null>(null);
  const debouncedSearch = useDebouncedValue(search.trim());

  const params = {
    page,
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
    ...(active ? { active: active === 'true' } : {}),
    ...(kind === 'students' && courseId ? { course_id: Number(courseId) } : {}),
  };
  const users = useQuery({
    queryKey: [...adminUsersKey(kind), 'list', params],
    queryFn: () => fetchAdminUsers(kind, params),
    placeholderData: keepPreviousData,
  });
  const courses = useQuery({
    queryKey: ['courses'],
    queryFn: fetchCourseOptions,
    enabled: kind === 'students',
  });

  // Filtro novo volta para a primeira página.
  const filter = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };

  const results = users.data?.results ?? [];

  return (
    <div className={styles.page}>
      <div className={styles.toolbar} role="search">
        <TextField
          label="Buscar"
          type="search"
          placeholder={SEARCH_HINT[kind]}
          value={search}
          onChange={(e) => filter(setSearch)(e.target.value)}
        />
        <Select
          label="Status"
          options={ACTIVE_OPTIONS}
          value={active}
          onChange={(e) => filter(setActive)(e.target.value)}
        />
        {kind === 'students' && (
          <Select
            label="Curso"
            options={[
              { value: '', label: 'Todos os cursos' },
              ...(courses.data ?? []).map((c) => ({ value: String(c.id), label: c.name })),
            ]}
            value={courseId}
            onChange={(e) => filter(setCourseId)(e.target.value)}
          />
        )}
      </div>

      {users.isPending ? (
        <div className={styles.center}>
          <Spinner label="Carregando usuários" />
        </div>
      ) : users.isError ? (
        <LoadError what="os usuários" onRetry={() => void users.refetch()}>
          {apiMessage(users.error, 'Verifique sua conexão e tente novamente.')}
        </LoadError>
      ) : results.length === 0 ? (
        <EmptyState
          title="Nenhum usuário encontrado"
          description="Ajuste a busca ou os filtros selecionados."
        />
      ) : (
        <>
          <div className={styles.tableWrap}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>Nome</TableHeader>
                  <TableHeader>E-mail</TableHeader>
                  <TableHeader>{EXTRA_COLUMN[kind]}</TableHeader>
                  <TableHeader>Status</TableHeader>
                  <TableHeader>Ações</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {results.map((user) => (
                  <TableRow key={user.user_id}>
                    <TableCell>{user.name}</TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>{extraCell(user)}</TableCell>
                    <TableCell>
                      <Badge tone={user.active ? 'success' : 'neutral'}>
                        {user.active ? 'Ativo' : 'Inativo'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="secondary"
                        size="small"
                        onClick={() => setOpenId(user.user_id)}
                        aria-label={`Ver detalhes de ${user.name}`}
                      >
                        Detalhes
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pagination
            page={page}
            pageCount={Math.ceil((users.data?.count ?? 0) / PAGE_SIZE)}
            onPageChange={setPage}
          />
        </>
      )}

      <UserDialog kind={kind} userId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
