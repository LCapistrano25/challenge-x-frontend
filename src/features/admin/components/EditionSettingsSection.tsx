import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { getApiError, getFieldErrors, type ApiError } from '@/shared/lib/api-error';
import { Alert, Badge, Button, ConfirmDialog, TextField, notify } from '@/shared/ui';
import { useNavigate } from 'react-router-dom';
import {
  closeEdition,
  deleteEdition,
  publishEdition,
  updateEdition,
  type Edition,
} from '../api/editions.api';
import { resetAdminEditionSelection } from '../hooks/useAdminEdition';
import { useInvalidateEdition, usePublicationPendingMessages } from '../hooks/useEditions';
import { EDITION_STATUS_LABEL, EDITION_STATUS_TONE, formatDateTime } from '../lib/editions';
import { describeSetupError } from '../lib/errors';
import { validatePdfFile } from '../lib/pdf';
import { Section } from './Section';
import styles from './Admin.module.css';

/** Lista os itens de `details` (ex.: pendências de publicação) em texto legível. */
function detailLines(details: ApiError['details']): string[] {
  if (!details) return [];
  return Object.entries(details).flatMap(([key, value]) =>
    Array.isArray(value)
      ? value.map(String)
      : [key === 'published_edition' ? String(value) : `${key}: ${String(value)}`],
  );
}

/** Dados gerais, limites de equipe (RF48), publicação e encerramento (RF47) da edição. */
export function EditionSettingsSection({ edition }: { edition: Edition }) {
  const invalidate = useInvalidateEdition();
  const [name, setName] = useState(edition.name ?? '');
  const [minMembers, setMinMembers] = useState(String(edition.min_members));
  const [maxMembers, setMaxMembers] = useState(String(edition.max_members));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const navigate = useNavigate();
  const pending = usePublicationPendingMessages(edition).data ?? [];
  const [confirm, setConfirm] = useState<'publish' | 'close' | 'delete' | null>(null);
  const [publishError, setPublishError] = useState<ApiError | null>(null);
  const [notice, setNotice] = useState<File | null>(null);
  const [noticeError, setNoticeError] = useState<string | null>(null);
  const closed = edition.status === 'CLOSED';
  const limitsLocked = edition.status !== 'SETUP';

  const save = useMutation({
    mutationFn: () =>
      updateEdition(edition.id, {
        name: name.trim() || null,
        ...(limitsLocked
          ? {}
          : { min_members: Number(minMembers), max_members: Number(maxMembers) }),
      }),
    onSuccess: () => {
      notify.success('Edição atualizada.');
      void invalidate();
    },
    onError: (error) => {
      const fields = getFieldErrors(error);
      if (Object.keys(fields).length) setErrors(fields);
      else notify.error(describeSetupError(error, 'Não foi possível salvar a edição.'));
    },
  });

  const publish = useMutation({
    mutationFn: (file: File) => publishEdition(edition.id, file),
    onSuccess: () => {
      setConfirm(null);
      setPublishError(null);
      notify.success('Edital publicado.');
      void invalidate();
    },
    onError: (error) => {
      setConfirm(null);
      const apiError = getApiError(error);
      if (apiError) setPublishError(apiError);
      else notify.error('Não foi possível publicar a edição.');
    },
  });

  const close = useMutation({
    mutationFn: () => closeEdition(edition.id),
    onSuccess: () => {
      setConfirm(null);
      notify.success('Edição encerrada.');
      void invalidate();
    },
    onError: (error) => {
      setConfirm(null);
      notify.error(describeSetupError(error, 'Não foi possível encerrar a edição.'));
    },
  });

  const remove = useMutation({
    mutationFn: () => deleteEdition(edition.id),
    onSuccess: () => {
      resetAdminEditionSelection();
      notify.success('Edição excluída.');
      void invalidate();
      navigate('/admin/edicoes');
    },
    onError: (error) => {
      setConfirm(null);
      // Publicada por outra pessoa: recarrega a edição, o que esconde o botão.
      if (getApiError(error)?.code === 'edition_not_in_setup') void invalidate();
      notify.error(describeSetupError(error, 'Não foi possível excluir a edição.'));
    },
  });

  async function chooseNotice(file: File | null) {
    const reason = file ? await validatePdfFile(file) : null;
    setNoticeError(reason);
    setNotice(reason ? null : file);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    const min = Number(minMembers);
    const max = Number(maxMembers);
    if (!limitsLocked) {
      if (!Number.isInteger(min) || min < 1) next.min_members = 'Mínimo de 1 integrante.';
      if (!Number.isInteger(max) || max < 1) next.max_members = 'Mínimo de 1 integrante.';
      else if (max > 20) next.max_members = 'Máximo de 20 integrantes.';
      else if (min > max) next.max_members = 'O máximo deve ser maior ou igual ao mínimo.';
    }
    setErrors(next);
    if (Object.keys(next).length === 0) save.mutate();
  }

  return (
    <Section
      title="Dados da edição"
      actions={
        <>
          <Badge tone={EDITION_STATUS_TONE[edition.status]}>
            {EDITION_STATUS_LABEL[edition.status]}
          </Badge>
          {edition.status === 'SETUP' && (
            <>
              <Button variant="danger" onClick={() => setConfirm('delete')}>
                Excluir edição
              </Button>
              <Button
                disabled={!notice || pending.length > 0}
                onClick={() => setConfirm('publish')}
              >
                Publicar edital
              </Button>
            </>
          )}
          {edition.status === 'PUBLISHED' && (
            <Button variant="danger" onClick={() => setConfirm('close')}>
              Encerrar edição
            </Button>
          )}
        </>
      }
    >
      <dl className={styles.summary}>
        <div>
          <dt>Ano/semestre</dt>
          <dd>
            {edition.year}/{edition.semester}
          </dd>
        </div>
        <div>
          <dt>Publicada em</dt>
          <dd>{formatDateTime(edition.published_at)}</dd>
        </div>
        <div>
          <dt>Encerrada em</dt>
          <dd>{formatDateTime(edition.closed_at)}</dd>
        </div>
        <div>
          <dt>Edital</dt>
          <dd>
            {edition.regulation_url ? (
              <a className="link" href={edition.regulation_url} target="_blank" rel="noreferrer">
                Abrir PDF
              </a>
            ) : (
              '—'
            )}
          </dd>
        </div>
      </dl>

      {edition.status === 'SETUP' && (
        <label className={styles.fileLabel}>
          Edital em PDF (obrigatório para publicar)
          <input
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => void chooseNotice(e.target.files?.[0] ?? null)}
            aria-invalid={noticeError ? true : undefined}
          />
          {noticeError && (
            <span role="alert" className={styles.fileError}>
              {noticeError}
            </span>
          )}
        </label>
      )}

      {pending.length > 0 && (
        <Alert tone="warning" title="Não é possível publicar agora.">
          <ul>
            {pending.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </Alert>
      )}

      {publishError && (
        <Alert tone="danger" title={publishError.message || 'Não foi possível publicar.'}>
          {detailLines(publishError.details).length > 0 ? (
            <ul>
              {detailLines(publishError.details).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : (
            'Revise ODS, categorias, desafios, critérios e etapas antes de publicar.'
          )}
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <fieldset className={styles.formGrid} disabled={closed}>
          <TextField
            label="Nome"
            maxLength={100}
            placeholder={`Desafio X ${edition.year}/${edition.semester}`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={errors.name}
          />
          <TextField
            label="Mínimo de integrantes"
            type="number"
            min={1}
            disabled={limitsLocked}
            value={minMembers}
            onChange={(e) => setMinMembers(e.target.value)}
            error={errors.min_members}
          />
          <TextField
            label="Máximo de integrantes"
            type="number"
            min={1}
            disabled={limitsLocked}
            value={maxMembers}
            onChange={(e) => setMaxMembers(e.target.value)}
            error={errors.max_members}
          />
          <Button type="submit" loading={save.isPending}>
            Salvar dados
          </Button>
        </fieldset>
        {limitsLocked && (
          <p className={styles.lockedNote}>
            Mínimo e máximo de integrantes: congelados após a publicação.
          </p>
        )}
      </form>

      <ConfirmDialog
        open={confirm === 'publish'}
        onOpenChange={(open) => !open && setConfirm(null)}
        title="Publicar o edital?"
        description="Após a publicação, etapas, pontuações, critérios por etapa e limites de equipe ficam congelados."
        confirmLabel="Publicar"
        loading={publish.isPending}
        onConfirm={() => notice && publish.mutate(notice)}
      />
      <ConfirmDialog
        open={confirm === 'delete'}
        onOpenChange={(open) => !open && setConfirm(null)}
        title="Excluir a edição?"
        description="A exclusão é irreversível e leva junto os desafios, as categorias, os critérios, as etapas, as ODS habilitadas, os avaliadores vinculados e o formulário da final. Os cursos e as ODS do catálogo não são afetados."
        confirmText={`EXCLUIR ${edition.year}`}
        confirmLabel="Excluir edição"
        tone="danger"
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
      />
      <ConfirmDialog
        open={confirm === 'close'}
        onOpenChange={(open) => !open && setConfirm(null)}
        title="Encerrar a edição?"
        description="O encerramento é irreversível: bloqueia novas entregas, avaliações e alterações, e o acesso dos avaliadores externos expira."
        confirmText={`ENCERRAR ${edition.year}`}
        confirmLabel="Encerrar edição"
        tone="danger"
        loading={close.isPending}
        onConfirm={() => close.mutate()}
      />
    </Section>
  );
}
