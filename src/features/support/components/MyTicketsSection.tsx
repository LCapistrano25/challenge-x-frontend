import { useId, useState } from 'react';
import { Badge, EmptyState, LoadError, Modal, Pagination, Spinner } from '@/shared/ui';
import { useMyTicket, useMyTickets } from '../hooks/useMyTickets';
import { TICKET_STATUS_LABEL, TICKET_STATUS_TONE, formatDateTime } from '../lib/ticket-labels';
import styles from './MyTickets.module.css';

const PAGE_SIZE = 20; // padrão da API (P-38)

function TicketDetailDialog({
  ticketId,
  onClose,
}: {
  ticketId: string | null;
  onClose: () => void;
}) {
  const ticket = useMyTicket(ticketId);
  const data = ticket.data;
  return (
    <Modal
      open={ticketId !== null}
      onOpenChange={(open) => !open && onClose()}
      title={data?.title ?? 'Chamado'}
    >
      {ticket.isPending ? (
        <Spinner label="Carregando o chamado" />
      ) : ticket.isError || !data ? (
        <LoadError what="o chamado" onRetry={() => void ticket.refetch()} />
      ) : (
        <dl className={styles.detail}>
          <dt>Situação</dt>
          <dd>
            <Badge tone={TICKET_STATUS_TONE[data.status]}>{TICKET_STATUS_LABEL[data.status]}</Badge>
          </dd>
          <dt>Aberto em</dt>
          <dd>{formatDateTime(data.created_at)}</dd>
          <dt>Mensagem</dt>
          <dd className={styles.pre}>{data.description}</dd>
          <dt>Resposta da organização</dt>
          <dd className={styles.pre}>{data.support_response ?? 'Ainda sem resposta.'}</dd>
          {data.responded_at && (
            <>
              <dt>Respondido em</dt>
              <dd>{formatDateTime(data.responded_at)}</dd>
            </>
          )}
        </dl>
      )}
    </Modal>
  );
}

/** "Meus chamados": GET /api/support/tickets e detalhe em GET /api/support/tickets/{id}. */
export function MyTicketsSection() {
  const titleId = useId();
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const tickets = useMyTickets(page);
  const results = tickets.data?.results ?? [];

  return (
    <section className={styles.section} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.title}>
        Meus chamados
      </h2>
      {tickets.isPending ? (
        <Spinner label="Carregando seus chamados" />
      ) : tickets.isError ? (
        <LoadError what="seus chamados" onRetry={() => void tickets.refetch()} />
      ) : results.length === 0 ? (
        <EmptyState
          title="Nenhum chamado aberto"
          description="Quando você falar com a organização, o chamado aparece aqui."
        />
      ) : (
        <>
          <ul className={styles.list}>
            {results.map((ticket) => (
              <li key={ticket.id}>
                <button type="button" className={styles.item} onClick={() => setOpenId(ticket.id)}>
                  <span className={styles.itemTitle}>{ticket.title}</span>
                  <span className={styles.meta}>
                    <time dateTime={ticket.created_at}>{formatDateTime(ticket.created_at)}</time>
                    <Badge tone={TICKET_STATUS_TONE[ticket.status]}>
                      {TICKET_STATUS_LABEL[ticket.status]}
                    </Badge>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Pagination
            page={page}
            pageCount={Math.ceil((tickets.data?.count ?? 0) / PAGE_SIZE)}
            onPageChange={setPage}
          />
        </>
      )}
      <TicketDetailDialog ticketId={openId} onClose={() => setOpenId(null)} />
    </section>
  );
}
