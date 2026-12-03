import { useState, type FormEvent } from 'react';
import { Button, TextField, notify } from '@/shared/ui';
import { useUpdateStagesInSequence } from '../../hooks/useEvaluationSetup';
import {
  checkDistribution,
  distributionValues,
  planDistribution,
  scoredStages,
} from '../../lib/distribution';
import { describeSetupError } from '../../lib/errors';
import { pointsLabel } from '../../lib/score';
import type { Stage } from '../../types';
import { Notice, SetupCard } from './SetupParts';
import styles from './Setup.module.css';

/** Distribuição dos 10,0 pontos entre as etapas pontuadas. Salvar só com a soma exata. */
export function DistributionCard({ stages }: { stages: readonly Stage[] }) {
  const updateStages = useUpdateStagesInSequence();
  // Rascunho da distribuição; `null` = mostra o que está salvo.
  const [draft, setDraft] = useState<Record<number, string> | null>(null);
  const [changedId, setChangedId] = useState<number | undefined>();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const scored = scoredStages(stages);
  const saved = distributionValues(stages);
  const values = draft ?? saved;
  const dirty = draft !== null && scored.some((stage) => draft[stage.id] !== saved[stage.id]);
  const check = checkDistribution(stages, values, changedId);

  function change(stageId: number, value: string) {
    setDraft({ ...values, [stageId]: value });
    setChangedId(stageId);
    setSubmitError(null);
  }

  function discard() {
    setDraft(null);
    setChangedId(undefined);
    setSubmitError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty || !check.exact || updateStages.isPending) return;
    const plan = planDistribution(stages, values);
    try {
      await updateStages.mutateAsync(
        plan.map((change) => ({ stageId: change.stageId, input: { max_score: change.max_score } })),
      );
      notify.success('Pontuações salvas: 10,0 pontos distribuídos.');
      discard();
    } catch (error) {
      setSubmitError(
        describeSetupError(
          error,
          'Não foi possível salvar as pontuações. Recarregue a página e confira os valores.',
        ),
      );
    }
  }

  if (scored.length === 0) return null;

  return (
    <SetupCard
      as="form"
      title={`Distribuição dos 10,0 pontos${dirty ? ' • alterações não salvas' : ''}`}
      subtitle="Quanto cada etapa pontuada vale. A formação e a etapa final não valem pontos."
      onSubmit={handleSubmit}
      noValidate
    >
      <div className={styles.fields}>
        <div className={styles.row}>
          {scored.map((stage) => (
            <TextField
              key={stage.id}
              label={`${stage.name} *`}
              inputMode="decimal"
              value={values[stage.id] ?? ''}
              error={dirty ? check.errors[stage.id] : undefined}
              onChange={(event) => change(stage.id, event.target.value)}
            />
          ))}
        </div>
      </div>

      {dirty && check.problem && (
        <Notice tone="danger" title={check.problem.title}>
          {check.problem.detail}
        </Notice>
      )}
      {dirty && check.exact && (
        <Notice tone="success" title={`Nova soma: ${pointsLabel(check.total)}`}>
          A distribuição fecha em 10,0. Salve para aplicar às etapas.
        </Notice>
      )}

      <div className={styles.actions}>
        <div className={styles.buttons}>
          <Button
            type="button"
            variant="secondary"
            size="large"
            onClick={discard}
            disabled={!dirty}
          >
            Descartar alterações
          </Button>
          <Button
            type="submit"
            size="large"
            loading={updateStages.isPending}
            disabled={!dirty || !check.exact}
          >
            {updateStages.isPending ? 'Salvando…' : 'Salvar pontuações'}
          </Button>
        </div>
        {submitError && (
          <p role="alert" className={styles.actionsError}>
            {submitError}
          </p>
        )}
        {dirty && !check.exact && (
          <p className={styles.actionsHint}>
            Salvar bloqueado até que a soma seja exatamente 10,0 pontos.
          </p>
        )}
      </div>
    </SetupCard>
  );
}
