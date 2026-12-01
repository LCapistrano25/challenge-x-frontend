import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Avatar, Button, Modal, TextField, Textarea, notify } from '@/shared/ui';
import {
  createRectification,
  fetchProjectEvaluations,
  fetchRectifications,
} from '../api/rectifications.api';
import { formatDay, toDateInput } from '../lib/dates';
import { describeSetupError } from '../lib/errors';
import { sumPoints } from '../lib/score';
import type { AdminEvaluation } from '../types';
import styles from './Admin.module.css';
import history from './History.module.css';
import teamStyles from '../pages/AdminTeams.module.css';

const day = (iso: string) => formatDay(toDateInput(iso));
/** Notas com 2 casas e vírgula ("9,50"). */
const score = (value: string | number) =>
  Number(value).toLocaleString('pt-BR', { minimumFractionDigits: 2 });

type Item = AdminEvaluation['items'][number];

/** Avaliações finalizadas do projeto, com a retificação de nota e o histórico (RF14, RF16). */
export function ProjectEvaluationsSection({
  projectId,
  readOnly,
}: {
  projectId: number;
  readOnly: boolean;
}) {
  const { data = [], isError } = useQuery({
    queryKey: ['admin', 'project-evaluations', projectId],
    queryFn: () => fetchProjectEvaluations(projectId),
  });

  return (
    <section className={teamStyles.card} aria-label="Avaliações finalizadas">
      <h3 className={teamStyles.cardTitle}>Avaliações finalizadas</h3>
      {isError ? (
        <Alert tone="danger" title="Não foi possível carregar as avaliações.">
          Recarregue a página para tentar de novo.
        </Alert>
      ) : data.length === 0 ? (
        <p className={teamStyles.cardMeta}>Nenhuma avaliação finalizada.</p>
      ) : (
        data.map((evaluation) => (
          <Evaluation key={evaluation.id} evaluation={evaluation} readOnly={readOnly} />
        ))
      )}
    </section>
  );
}

function Evaluation({ evaluation, readOnly }: { evaluation: AdminEvaluation; readOnly: boolean }) {
  const [item, setItem] = useState<Item | null>(null);
  const rectifications = useQuery({
    queryKey: ['admin', 'rectifications', evaluation.id],
    queryFn: () => fetchRectifications(evaluation.id),
  });
  const { stage, teacher, items } = evaluation;
  const sum = (field: 'points' | 'max_score') =>
    score(sumPoints(items.map((row) => Number(row[field]))));

  return (
    <article
      className={history.evaluation}
      aria-label={`Avaliação de ${teacher.name} em ${stage.name}`}
    >
      <header className={history.evaluationHead}>
        <Avatar name={teacher.name} />
        <div className={history.who}>
          <strong>
            {stage.name} · {teacher.name}
          </strong>
          <span className={history.muted}>Finalizada em {day(evaluation.finalized_at)}</span>
        </div>
        <div className={history.total}>
          <span className={history.muted}>Soma das notas</span>
          <strong>
            {sum('points')} <span>de {sum('max_score')}</span>
          </strong>
        </div>
      </header>
      {rectifications.isError && (
        <p role="alert" className={history.criterion}>
          Não foi possível carregar o histórico de retificações.
        </p>
      )}
      <ul className={history.list}>
        {items.map((row) => {
          // Da mais recente para a mais antiga.
          const changes = (rectifications.data ?? [])
            .filter((entry) => entry.stage_criterion_id === row.stage_criterion_id)
            .reverse();
          return (
            <li
              key={row.stage_criterion_id}
              className={history.criterion}
              aria-label={`Critério ${row.criterion_name}`}
            >
              <div className={history.criterionRow}>
                <span className={history.criterionName}>
                  {row.criterion_name}
                  {changes.length > 0 && <span className={history.tag}>Retificada</span>}
                </span>
                <span>
                  <strong>{score(row.points)}</strong> de {score(row.max_score)}
                </span>
                {!readOnly && (
                  <Button
                    size="small"
                    variant="secondary"
                    aria-label={`Retificar ${row.criterion_name} de ${teacher.name} em ${stage.name}`}
                    onClick={() => setItem(row)}
                  >
                    Retificar
                  </Button>
                )}
              </div>
              {changes.length > 0 && (
                <ul className={history.list}>
                  {changes.map((entry) => (
                    <li key={entry.id} className={history.change}>
                      <span>
                        <s>{score(entry.previous_points)}</s> →{' '}
                        <strong>{score(entry.new_points)}</strong>
                      </span>
                      <span className={history.muted}>{day(entry.rectified_at)}</span>
                      <span>{entry.reason}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      {item && (
        <RectifyDialog evaluationId={evaluation.id} item={item} onClose={() => setItem(null)} />
      )}
    </article>
  );
}

function RectifyDialog({
  evaluationId,
  item,
  onClose,
}: {
  evaluationId: number;
  item: Item;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [points, setPoints] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<{ points?: string; reason?: string }>({});

  const save = useMutation({
    mutationFn: (newPoints: string) =>
      createRectification(evaluationId, {
        stage_criterion_id: item.stage_criterion_id,
        new_points: newPoints,
        reason: reason.trim(),
      }),
    onSuccess: () => {
      notify.success('Nota retificada.');
      void queryClient.invalidateQueries();
      onClose();
    },
  });

  function confirm() {
    const text = points.trim().replace(',', '.');
    const value = Number(text);
    const found: typeof errors = {};
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(text) || value > Number(item.max_score)) {
      found.points = `Informe um valor de 0 a ${score(item.max_score)}.`;
    } else if (value === Number(item.points)) {
      found.points = 'A nova nota é igual à atual.';
    }
    if (!reason.trim()) found.reason = 'Informe a justificativa.';
    setErrors(found);
    if (Object.keys(found).length === 0) save.mutate(value.toFixed(2));
  }

  return (
    <Modal
      open
      onOpenChange={(open) => !open && !save.isPending && onClose()}
      title={`Retificar a nota de ${item.criterion_name}`}
      description={`Nota atual: ${score(item.points)} de ${score(item.max_score)}. A nota da etapa é recalculada.`}
    >
      <div className={styles.stack}>
        <TextField
          label="Nova nota *"
          inputMode="decimal"
          value={points}
          error={errors.points}
          onChange={(event) => {
            setPoints(event.target.value);
            setErrors((current) => ({ ...current, points: undefined }));
          }}
        />
        <Textarea
          label="Justificativa *"
          value={reason}
          error={errors.reason}
          hint="Fica no histórico, que não pode ser alterado."
          onChange={(event) => {
            setReason(event.target.value);
            setErrors((current) => ({ ...current, reason: undefined }));
          }}
        />
        {save.isError && (
          <p role="alert">{describeSetupError(save.error, 'Não foi possível retificar a nota.')}</p>
        )}
        <div className={styles.dialogActions}>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button onClick={confirm} loading={save.isPending}>
            Retificar nota
          </Button>
        </div>
      </div>
    </Modal>
  );
}
