import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { getApiError } from '@/shared/lib/api-error';
import {
  Alert,
  Badge,
  Button,
  ConfirmDialog,
  Modal,
  Select,
  Spinner,
  TextField,
  notify,
} from '@/shared/ui';
import {
  fetchAdminUser,
  fetchCourseOptions,
  setAdminUserStatus,
  updateAdminUser,
  type AdminUser,
  type AdminUserKind,
  type AdminUserUpdate,
} from '../api/users.api';
import { apiMessage } from '../lib/api-message';
import { adminUsersKey } from '../lib/query-keys';
import styles from './AdminOps.module.css';

type FormValues = {
  name: string;
  registration_number: string;
  course_id: string;
  term: string;
  institution: string;
};

function toValues(user: AdminUser): FormValues {
  return {
    name: user.name,
    registration_number: 'registration_number' in user ? user.registration_number : '',
    course_id: 'course' in user ? String(user.course.id) : '',
    term: 'term' in user ? String(user.term) : '',
    institution: 'institution' in user ? (user.institution ?? '') : '',
  };
}

/** Só envia o que mudou (PATCH parcial; o contrato exige ao menos um campo). */
function toUpdate(kind: AdminUserKind, user: AdminUser, v: FormValues): AdminUserUpdate {
  const base = toValues(user);
  const out: AdminUserUpdate = {};
  if (v.name.trim() !== base.name) out.name = v.name.trim();
  if (kind === 'students') {
    if (v.registration_number.trim() !== base.registration_number)
      out.registration_number = v.registration_number.trim();
    if (v.course_id !== base.course_id) out.course_id = Number(v.course_id);
    if (v.term !== base.term) out.term = Number(v.term);
  }
  if (kind === 'external-evaluators' && v.institution.trim() !== base.institution) {
    out.institution = v.institution.trim() || null;
  }
  return out;
}

function UserDetails({ user }: { user: AdminUser }) {
  return (
    <dl className={styles.detail}>
      <dt>E-mail</dt>
      <dd>{user.email}</dd>
      <dt>Status</dt>
      <dd>
        <Badge tone={user.active ? 'success' : 'neutral'}>
          {user.active ? 'Ativo' : 'Inativo'}
        </Badge>
      </dd>
      {'registration_number' in user && (
        <>
          <dt>Matrícula</dt>
          <dd>{user.registration_number}</dd>
          <dt>Curso</dt>
          <dd>
            {user.course.name} · {user.term}º período
          </dd>
        </>
      )}
      {'courses' in user && (
        <>
          <dt>Cursos</dt>
          <dd>
            {user.courses.length === 0
              ? 'Nenhum curso vinculado'
              : user.courses
                  .map((link) => `${link.course.name}${link.active ? '' : ' (inativo)'}`)
                  .join(', ')}
          </dd>
        </>
      )}
      {'institution' in user && (
        <>
          <dt>Instituição</dt>
          <dd>{user.institution ?? '—'}</dd>
          <dt>Edições</dt>
          <dd>
            {user.editions.length === 0
              ? 'Nenhuma edição'
              : user.editions
                  .map((e) => e.edition.name ?? `${e.edition.year}/${e.edition.semester}`)
                  .join(', ')}
          </dd>
        </>
      )}
    </dl>
  );
}

function EditForm({
  kind,
  user,
  onDone,
}: {
  kind: AdminUserKind;
  user: AdminUser;
  onDone: () => void;
}) {
  const formId = useId();
  const queryClient = useQueryClient();
  const [values, setValues] = useState(() => toValues(user));
  const [errors, setErrors] = useState<Partial<Record<keyof FormValues, string>>>({});
  const courses = useQuery({
    queryKey: ['courses'],
    queryFn: fetchCourseOptions,
    enabled: kind === 'students',
  });

  const save = useMutation({
    mutationFn: (input: AdminUserUpdate) => updateAdminUser(kind, user.user_id, input),
    onSuccess: () => {
      notify.success('Cadastro atualizado.');
      void queryClient.invalidateQueries({ queryKey: adminUsersKey(kind) });
      onDone();
    },
    onError: (error) => {
      const apiError = getApiError(error);
      if (apiError?.code === 'registration_number_taken') {
        setErrors({ registration_number: apiError.message });
        return;
      }
      const details = apiError?.details as Record<string, string[]> | null | undefined;
      // Só vira erro de campo o que o formulário mostra; o resto cai no aviso geral abaixo.
      const fieldErrors = Object.entries(details ?? {})
        .filter(([k]) => k in values)
        .map(([k, msgs]) => [k, String(msgs[0] ?? '')]);
      if (fieldErrors.length > 0) {
        setErrors(Object.fromEntries(fieldErrors));
        return;
      }
      notify.error(apiMessage(error, 'Não foi possível salvar o cadastro.'));
    },
  });

  function set<K extends keyof FormValues>(key: K, value: string) {
    setValues((v) => ({ ...v, [key]: value }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: typeof errors = {};
    if (!values.name.trim()) found.name = 'Informe o nome.';
    if (kind === 'students') {
      if (!values.registration_number.trim()) found.registration_number = 'Informe a matrícula.';
      if (!(Number(values.term) >= 1)) found.term = 'Informe um período válido.';
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const input = toUpdate(kind, user, values);
    if (Object.keys(input).length === 0) {
      onDone();
      return;
    }
    save.mutate(input);
  }

  return (
    <form id={formId} className={styles.form} onSubmit={handleSubmit} noValidate>
      <TextField
        label="Nome *"
        value={values.name}
        maxLength={150}
        onChange={(e) => set('name', e.target.value)}
        error={errors.name}
      />
      {kind === 'students' && (
        <>
          <TextField
            label="Matrícula *"
            value={values.registration_number}
            maxLength={30}
            onChange={(e) => set('registration_number', e.target.value)}
            error={errors.registration_number}
          />
          <Select
            label="Curso *"
            value={values.course_id}
            onChange={(e) => set('course_id', e.target.value)}
            options={(courses.data ?? ('course' in user ? [user.course] : [])).map((c) => ({
              value: String(c.id),
              label: c.name,
            }))}
            error={errors.course_id}
          />
          <TextField
            label="Período *"
            type="number"
            min={1}
            value={values.term}
            onChange={(e) => set('term', e.target.value)}
            error={errors.term}
          />
        </>
      )}
      {kind === 'external-evaluators' && (
        <TextField
          label="Instituição"
          value={values.institution}
          maxLength={150}
          onChange={(e) => set('institution', e.target.value)}
          error={errors.institution}
        />
      )}
      <div className={styles.dialogActions}>
        <Button variant="secondary" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" loading={save.isPending}>
          Salvar
        </Button>
      </div>
    </form>
  );
}

export interface UserDialogProps {
  kind: AdminUserKind;
  userId: number | null;
  onClose: () => void;
}

/** Detalhe, edição (PATCH) e ativação/desativação (PATCH .../status) de um usuário. */
export function UserDialog({ kind, userId, onClose }: UserDialogProps) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const user = useQuery({
    queryKey: [...adminUsersKey(kind), 'detail', userId],
    queryFn: () => fetchAdminUser(kind, userId!),
    enabled: userId !== null,
  });

  const status = useMutation({
    mutationFn: (active: boolean) => setAdminUserStatus(kind, userId!, active),
    onSuccess: (result) => {
      notify.success(result.active ? 'Usuário ativado.' : 'Usuário desativado.');
      setConfirming(false);
      void queryClient.invalidateQueries({ queryKey: adminUsersKey(kind) });
    },
    onError: (error) => notify.error(apiMessage(error, 'Não foi possível alterar o status.')),
  });

  function handleOpenChange(open: boolean) {
    if (!open) {
      setEditing(false);
      onClose();
    }
  }

  const data = user.data;

  return (
    <>
      <Modal
        open={userId !== null}
        onOpenChange={handleOpenChange}
        title={data ? data.name : 'Usuário'}
        size="lg"
      >
        {user.isPending ? (
          <div className={styles.center}>
            <Spinner label="Carregando o cadastro" />
          </div>
        ) : user.isError || !data ? (
          <Alert tone="danger" title="Não foi possível carregar o cadastro.">
            {apiMessage(user.error, 'Tente novamente em instantes.')}
          </Alert>
        ) : editing ? (
          <EditForm kind={kind} user={data} onDone={() => setEditing(false)} />
        ) : (
          <div className={styles.form}>
            <UserDetails user={data} />
            <div className={styles.actions}>
              <Button
                variant={data.active ? 'danger' : 'secondary'}
                onClick={() => setConfirming(true)}
              >
                {data.active ? 'Desativar' : 'Ativar'}
              </Button>
              <Button onClick={() => setEditing(true)}>Editar</Button>
            </div>
          </div>
        )}
      </Modal>
      {data && (
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={data.active ? `Desativar ${data.name}?` : `Ativar ${data.name}?`}
          description={
            data.active
              ? 'O usuário perde o acesso imediatamente. O cadastro e o histórico são preservados.'
              : 'O usuário volta a acessar a plataforma.'
          }
          confirmLabel={data.active ? 'Desativar' : 'Ativar'}
          tone={data.active ? 'danger' : 'primary'}
          loading={status.isPending}
          onConfirm={() => status.mutate(!data.active)}
        />
      )}
    </>
  );
}
