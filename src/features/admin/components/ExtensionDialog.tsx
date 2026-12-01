import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button, Modal, TextField, Textarea, notify } from '@/shared/ui';
import { formatDay } from '../lib/dates';
import { describeSetupError } from '../lib/errors';
import styles from './Admin.module.css';

export interface ExtensionValues {
  endDay: string;
  /** Vazio = manter o prazo de avaliação atual. */
  evaluationDay: string;
  reason: string;
}

interface ExtensionDialogProps {
  title: string;
  description: string;
  endLabel: string;
  confirmLabel: string;
  successMessage: string;
  /** Fim atual (AAAA-MM-DD): o novo prazo precisa ser depois. */
  currentEndDay: string;
  /** Fim atual da avaliação; informado só quando a etapa é pontuada e o prazo pode mudar. */
  currentEvaluationDay?: string;
  submit: (values: ExtensionValues) => Promise<void>;
  onClose: () => void;
}

/**
 * Adiamento de prazo (de etapa ou de equipe). Sem <form>: é aberto de dentro do formulário
 * da etapa, e o envio de um formulário no portal subiria até ele.
 */
export function ExtensionDialog({
  title,
  description,
  endLabel,
  confirmLabel,
  successMessage,
  currentEndDay,
  currentEvaluationDay,
  submit,
  onClose,
}: ExtensionDialogProps) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState<ExtensionValues>({
    endDay: '',
    evaluationDay: '',
    reason: '',
  });
  const [errors, setErrors] = useState<Partial<ExtensionValues>>({});

  const save = useMutation({
    mutationFn: submit,
    onSuccess: () => {
      notify.success(successMessage);
      void queryClient.invalidateQueries();
      onClose();
    },
  });

  const update = (field: keyof ExtensionValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  function confirm() {
    const found: Partial<ExtensionValues> = {};
    const { endDay, evaluationDay } = values;
    if (!endDay || endDay <= currentEndDay) {
      found.endDay = `Escolha uma data depois de ${formatDay(currentEndDay)}.`;
    }
    if (currentEvaluationDay) {
      if (evaluationDay && evaluationDay <= currentEvaluationDay) {
        found.evaluationDay = `Escolha uma data depois de ${formatDay(currentEvaluationDay)}.`;
      } else if (endDay && (evaluationDay || currentEvaluationDay) <= endDay) {
        found.evaluationDay = 'A avaliação deve terminar depois do novo fim das entregas.';
      }
    }
    if (!values.reason.trim()) found.reason = 'Informe a justificativa.';
    setErrors(found);
    if (Object.keys(found).length === 0) {
      save.mutate({ ...values, reason: values.reason.trim() });
    }
  }

  return (
    <Modal
      open
      onOpenChange={(open) => !open && !save.isPending && onClose()}
      title={title}
      description={description}
    >
      <div className={styles.stack}>
        <TextField
          label={endLabel}
          type="date"
          value={values.endDay}
          error={errors.endDay}
          onChange={(event) => update('endDay', event.target.value)}
        />
        {currentEvaluationDay && (
          <TextField
            label="Novo fim da avaliação"
            type="date"
            value={values.evaluationDay}
            error={errors.evaluationDay}
            hint={`Em branco, continua ${formatDay(currentEvaluationDay)}.`}
            onChange={(event) => update('evaluationDay', event.target.value)}
          />
        )}
        <Textarea
          label="Justificativa *"
          value={values.reason}
          error={errors.reason}
          hint="Fica no histórico, que não pode ser alterado."
          onChange={(event) => update('reason', event.target.value)}
        />
        {save.isError && (
          <p role="alert">{describeSetupError(save.error, 'Não foi possível gravar o prazo.')}</p>
        )}
        <div className={styles.dialogActions}>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button onClick={confirm} loading={save.isPending}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
