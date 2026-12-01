import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Button, Checkbox, Spinner, notify } from '@/shared/ui';
import { saveEditionSdgs, type Edition } from '../api/editions.api';
import { useEditionSdgs, useInvalidateEdition, useSdgCatalog } from '../hooks/useEditions';
import { describeSetupError } from '../lib/errors';
import { Section } from './Section';
import styles from './Admin.module.css';

/** ODS habilitadas na edição (GET/PUT /api/admin/editions/{id}/sdgs; catálogo em GET /api/sdgs). */
export function EditionSdgsSection({ edition }: { edition: Edition }) {
  const catalog = useSdgCatalog();
  const enabled = useEditionSdgs(edition.id);
  const invalidate = useInvalidateEdition();
  // null = sem alterações locais: a seleção vem do servidor.
  const [draft, setDraft] = useState<Set<number> | null>(null);
  const locked = edition.status === 'CLOSED';

  const save = useMutation({
    mutationFn: (ids: number[]) => saveEditionSdgs(edition.id, ids),
    onSuccess: () => {
      setDraft(null);
      notify.success('ODS da edição atualizadas.');
      void invalidate();
    },
    onError: (error) => notify.error(describeSetupError(error, 'Não foi possível salvar as ODS.')),
  });

  const selected = draft ?? new Set((enabled.data ?? []).map((s) => s.id));

  function toggle(id: number) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setDraft(next);
  }

  return (
    <Section
      title="ODS habilitadas"
      description="Escolha os Objetivos de Desenvolvimento Sustentável que os desafios desta edição podem usar."
      actions={
        <Button
          onClick={() => save.mutate([...selected].sort((a, b) => a - b))}
          loading={save.isPending}
          disabled={locked || draft === null}
        >
          Salvar ODS
        </Button>
      }
    >
      {catalog.isPending || enabled.isPending ? (
        <div className={styles.center}>
          <Spinner label="Carregando ODS" />
        </div>
      ) : catalog.isError || enabled.isError ? (
        <Alert tone="danger" title="Não foi possível carregar as ODS.">
          {describeSetupError(catalog.error ?? enabled.error, 'Tente novamente.')}
        </Alert>
      ) : (
        <fieldset className={styles.checkGrid} disabled={locked}>
          <legend className={styles.muted}>
            {selected.size} de {catalog.data.length} ODS selecionadas
          </legend>
          {catalog.data.map((sdg) => (
            <Checkbox
              key={sdg.id}
              label={`ODS ${sdg.number} — ${sdg.title}`}
              checked={selected.has(sdg.id)}
              onChange={() => toggle(sdg.id)}
            />
          ))}
        </fieldset>
      )}
    </Section>
  );
}
