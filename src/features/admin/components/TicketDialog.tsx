import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import {
  ADMIN_TICKET_STATUS_LABEL,
  TICKET_PRIORITY_LABEL,
  formatDateTime,
  type SupportTicketPriority,
  type SupportTicketStatus,
} from '@/features/support';
import { Alert, Button, Modal, Select, Spinner, Textarea, notify } from '@/shared/ui';
import { fetchAdminTicket, updateAdminTicket, type SupportTicketAdmin } from '../api/support.api';
import { apiMessage } from '../lib/api-message';
import { adminTicketsKey } from '../lib/query-keys';
import styles from './AdminOps.module.css';

const options = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

function AttendForm({ ticket, onDone }: { ticket: SupportTicketAdmin; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<SupportTicketStatus>(ticket.status);
  const [priority, setPriority] = useState<SupportTicketPriority>(ticket.priority);
  const [response, setResponse] = useState(ticket.support_response ?? '');
  const [error, setError] = useState<string>();

  const save = useMutation({
    mutationFn: () =>
      updateAdminTicket(ticket.id, {
        status,
        priority,
        support_response: response.trim() || null,
      }),
    onSuccess: () => {
      notify.success('Chamado atualizado.');
      void queryClient.invalidateQueries({ queryKey: adminTicketsKey });
      onDone();
    },
    onError: (err) => notify.error(apiMessage(err, 'Não foi possível atualizar o chamado.')),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Encerrar sem resolver equivale a recusa e exige resposta (P-06/P-07).
    if (status === 'CLOSED' && !response.trim()) {
      setError('Informe a resposta ao encerrar o chamado.');
      return;
    }
    setError(undefined);
    save.mutate();
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <Select
        label="Situação"
        options={options(ADMIN_TICKET_STATUS_LABEL)}
        value={status}
        onChange={(e) => setStatus(e.target.value as SupportTicketStatus)}
      />
      <Select
        label="Prioridade"
        options={options(TICKET_PRIORITY_LABEL)}
        value={priority}
        onChange={(e) => setPriority(e.target.value as SupportTicketPriority)}
      />
      <Textarea
        label="Resposta ao solicitante"
        rows={5}
        value={response}
        onChange={(e) => {
          setResponse(e.target.value);
          setError(undefined);
        }}
        hint="Obrigatória ao encerrar o chamado."
        error={error}
      />
      <div className={styles.dialogActions}>
        <Button variant="secondary" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" loading={save.isPending}>
          Salvar atendimento
        </Button>
      </div>
    </form>
  );
}

/** Detalhe e atendimento de um chamado (GET/PATCH /api/admin/support/tickets/{id}). */
export function TicketDialog({
  ticketId,
  onClose,
}: {
  ticketId: string | null;
  onClose: () => void;
}) {
  const ticket = useQuery({
    queryKey: [...adminTicketsKey, 'detail', ticketId],
    queryFn: () => fetchAdminTicket(ticketId!),
    enabled: ticketId !== null,
  });
  const data = ticket.data;

  return (
    <Modal
      open={ticketId !== null}
      onOpenChange={(open) => !open && onClose()}
      title={data?.title ?? 'Chamado'}
      size="lg"
    >
      {ticket.isPending ? (
        <div className={styles.center}>
          <Spinner label="Carregando o chamado" />
        </div>
      ) : ticket.isError || !data ? (
        <Alert tone="danger" title="Não foi possível carregar o chamado.">
          {apiMessage(ticket.error, 'Tente novamente em instantes.')}
        </Alert>
      ) : (
        <div className={styles.form}>
          <dl className={styles.detail}>
            <dt>Solicitante</dt>
            <dd>
              {data.requester.name} · {data.requester.email}
            </dd>
            <dt>Aberto em</dt>
            <dd>{formatDateTime(data.created_at)}</dd>
            <dt>Responsável</dt>
            <dd>{data.assigned_to?.name ?? 'Sem responsável'}</dd>
            <dt>Mensagem</dt>
            <dd>{data.description}</dd>
            {data.responded_at && (
              <>
                <dt>Respondido em</dt>
                <dd>{formatDateTime(data.responded_at)}</dd>
              </>
            )}
          </dl>
          <AttendForm key={data.updated_at} ticket={data} onDone={onClose} />
        </div>
      )}
    </Modal>
  );
}
