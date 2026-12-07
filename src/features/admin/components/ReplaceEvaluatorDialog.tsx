import { useState } from 'react';
import { Alert, Button, Modal, Select, Spinner } from '@/shared/ui';
import type { ProjectEvaluators } from '../api/assignments.api';
import { useReplaceEvaluator, useSubstitutes } from '../hooks/useAssignments';
import { describeSetupError } from '../lib/errors';
import registry from './setup/Registry.module.css';

export interface ReplaceTarget {
  project: ProjectEvaluators;
  evaluator: ProjectEvaluators['evaluators'][number];
}

/** "Trocar": o substituto vem dos professores ativos do curso que ainda não estão no projeto. */
export function ReplaceEvaluatorDialog({
  target,
  onClose,
}: {
  target: ReplaceTarget | null;
  onClose: () => void;
}) {
  const [teacherId, setTeacherId] = useState('');
  const courseId = target?.project.course.id ?? 0;
  const substitutes = useSubstitutes(courseId, target !== null);
  const replace = useReplaceEvaluator();

  const assigned = new Set(target?.project.evaluators.map((e) => String(e.user_id)));
  const options = (substitutes.data ?? []).filter((t) => !assigned.has(String(t.user_id)));

  function close() {
    setTeacherId('');
    replace.reset();
    onClose();
  }

  async function submit() {
    if (!target || !teacherId) return;
    try {
      await replace.mutateAsync({
        projectId: target.project.project_id,
        userId: target.evaluator.user_id,
        teacherId: Number(teacherId),
      });
      close();
    } catch {
      // A mensagem da API aparece no corpo do diálogo.
    }
  }

  return (
    <Modal
      open={target !== null}
      onOpenChange={(open) => !open && close()}
      title="Trocar avaliador"
      description={target ? `Quem assume o lugar de ${target.evaluator.name}.` : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Cancelar
          </Button>
          <Button disabled={!teacherId} loading={replace.isPending} onClick={() => void submit()}>
            Trocar
          </Button>
        </>
      }
    >
      <div className={registry.modalBody}>
        {substitutes.isPending ? (
          <Spinner label="Carregando os professores…" />
        ) : substitutes.isError ? (
          <Alert tone="danger" title="Não foi possível carregar os professores.">
            Feche e tente de novo.
          </Alert>
        ) : options.length === 0 ? (
          <Alert tone="warning" title="Nenhum outro professor ativo no curso.">
            Vincule professores ao curso para trocar.
          </Alert>
        ) : (
          <Select
            label="Novo avaliador"
            value={teacherId}
            onChange={(event) => setTeacherId(event.target.value)}
            options={[
              { value: '', label: 'Escolha o professor' },
              ...options.map((t) => ({ value: String(t.user_id), label: t.name })),
            ]}
          />
        )}
        {replace.isError && (
          <Alert tone="danger" title="Não foi possível trocar.">
            {describeSetupError(replace.error, 'Tente novamente.')}
          </Alert>
        )}
      </div>
    </Modal>
  );
}
