import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { getApiError } from '@/shared/lib/api-error';
import { Button, Modal, TextField, Textarea, notify } from '@/shared/ui';
import { createSdg, deleteSdg, fetchAllSdgs, updateSdg } from '../api/catalog.api';
import { describeSetupError } from '../lib/errors';
import type { AdminSdg } from '../types';
import { CatalogSection } from './CatalogSection';
import styles from './Admin.module.css';

/** Catálogo global de ODS (RF48); a escolha das ODS de cada edição fica em "ODS habilitadas". */
export function SdgCatalogSection() {
  return (
    <CatalogSection<AdminSdg>
      title="Catálogo de ODS"
      description="Vale para todas as edições. O número não muda depois do cadastro."
      newLabel="Nova ODS"
      queryKey={['admin', 'sdgs', 'catalog']}
      fetchItems={fetchAllSdgs}
      setActive={(sdg, active) => updateSdg(sdg.id, { active })}
      remove={(sdg) => deleteSdg(sdg.id)}
      nameOf={(sdg) => `ODS ${sdg.number}`}
      columns={[
        { header: 'Número', cell: (sdg) => sdg.number },
        { header: 'Título', cell: (sdg) => sdg.title },
      ]}
      dialog={(sdg, onClose) => <SdgDialog sdg={sdg} onClose={onClose} />}
    />
  );
}

function SdgDialog({ sdg, onClose }: { sdg: AdminSdg | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [number, setNumber] = useState(sdg ? String(sdg.number) : '');
  const [title, setTitle] = useState(sdg?.title ?? '');
  const [description, setDescription] = useState(sdg?.description ?? '');
  const [errors, setErrors] = useState<{ number?: string; title?: string }>({});
  const [submitError, setSubmitError] = useState('');

  const save = useMutation({
    mutationFn: () => {
      const input = { title: title.trim(), description: description.trim() };
      return sdg ? updateSdg(sdg.id, input) : createSdg({ ...input, number: Number(number) });
    },
    onSuccess: () => {
      notify.success(sdg ? 'ODS atualizada.' : 'ODS cadastrada.');
      void queryClient.invalidateQueries();
      onClose();
    },
    onError: (failure) => {
      if (getApiError(failure)?.code === 'sdg_number_taken') {
        setErrors({ number: `ODS ${number} já cadastrada.` });
        return;
      }
      setSubmitError(describeSetupError(failure, 'Não foi possível salvar a ODS.'));
    },
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const found: typeof errors = {};
    const value = Number(number);
    if (!Number.isInteger(value) || value < 1 || value > 17) {
      found.number = 'Use um número de 1 a 17.';
    }
    if (!title.trim()) found.title = 'Informe o título.';
    setErrors(found);
    setSubmitError('');
    if (Object.keys(found).length === 0) save.mutate();
  }

  return (
    <Modal open onOpenChange={(open) => !open && onClose()} title={sdg ? 'Editar ODS' : 'Nova ODS'}>
      <form className={styles.stack} onSubmit={handleSubmit} noValidate>
        <TextField
          label="Número *"
          inputMode="numeric"
          value={number}
          disabled={Boolean(sdg)}
          error={errors.number}
          onChange={(event) => setNumber(event.target.value)}
        />
        <TextField
          label="Título *"
          value={title}
          maxLength={150}
          error={errors.title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <Textarea
          label="Descrição"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
        {submitError && <p role="alert">{submitError}</p>}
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
