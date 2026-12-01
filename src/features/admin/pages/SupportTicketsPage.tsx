import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  TICKET_PRIORITY_LABEL,
  ADMIN_TICKET_STATUS_LABEL,
  TICKET_STATUS_TONE,
  formatDateTime,
  type SupportTicketPriority,
  type SupportTicketStatus,
} from '@/features/support';
import { usePageHeader } from '@/shared/lib/page-header';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import {
  LoadError,
  Badge,
  Button,
  EmptyState,
  Pagination,
  Select,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TextField,
} from '@/shared/ui';
import { fetchAdminTickets } from '../api/support.api';
import { TicketDialog } from '../components/TicketDialog';
import { adminTicketsKey } from '../lib/query-keys';
import { apiMessage } from '../lib/api-message';
import styles from '../components/AdminOps.module.css';

const PAGE_SIZE = 20;

const withAll = (all: string, labels: Record<string, string>) => [
  { value: '', label: all },
  ...Object.entries(labels).map(([value, label]) => ({ value, label })),
];

/** Chamados de suporte (GET /api/admin/support/tickets) e atendimento. */
export function SupportTicketsPage() {
  usePageHeader('Chamados', 'Atenda os chamados abertos por alunos e professores.');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const debouncedSearch = useDebouncedValue(search.trim());

  const params = {
    page,
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
    ...(status ? { status: status as SupportTicketStatus } : {}),
    ...(priority ? { priority: priority as SupportTicketPriority } : {}),
  };
  const tickets = useQuery({
    queryKey: [...adminTicketsKey, params],
    queryFn: () => fetchAdminTickets(params),
    placeholderData: keepPreviousData,
  });

  // Filtro novo volta para a primeira página.
  const filter = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };
  const results = tickets.data?.results ?? [];

  return (
    <div className={styles.page}>
      <div className={styles.toolbar} role="search">
        <TextField
          label="Buscar"
          type="search"
          placeholder="Assunto ou solicitante"
          value={search}
          onChange={(e) => filter(setSearch)(e.target.value)}
        />
        <Select
          label="Situação"
          options={withAll('Todas as situações', ADMIN_TICKET_STATUS_LABEL)}
          value={status}
          onChange={(e) => filter(setStatus)(e.target.value)}
        />
        <Select
          label="Prioridade"
          options={withAll('Todas as prioridades', TICKET_PRIORITY_LABEL)}
          value={priority}
          onChange={(e) => filter(setPriority)(e.target.value)}
        />
      </div>

      {tickets.isPending ? (
        <div className={styles.center}>
          <Spinner label="Carregando chamados" />
        </div>
      ) : tickets.isError ? (
        <LoadError what="os chamados" onRetry={() => void tickets.refetch()}>
          {apiMessage(tickets.error, 'Verifique sua conexão e tente novamente.')}
        </LoadError>
      ) : results.length === 0 ? (
        <EmptyState
          title="Nenhum chamado encontrado"
          description="Ajuste a busca ou os filtros selecionados."
        />
      ) : (
        <>
          <div className={styles.tableWrap}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>Assunto</TableHeader>
                  <TableHeader>Solicitante</TableHeader>
                  <TableHeader>Prioridade</TableHeader>
                  <TableHeader>Situação</TableHeader>
                  <TableHeader>Aberto em</TableHeader>
                  <TableHeader>Ações</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {results.map((ticket) => (
                  <TableRow key={ticket.id}>
                    <TableCell>{ticket.title}</TableCell>
                    <TableCell>{ticket.requester.name}</TableCell>
                    <TableCell>{TICKET_PRIORITY_LABEL[ticket.priority]}</TableCell>
                    <TableCell>
                      <Badge tone={TICKET_STATUS_TONE[ticket.status]}>
                        {ADMIN_TICKET_STATUS_LABEL[ticket.status]}
                      </Badge>
                    </TableCell>
                    <TableCell>{formatDateTime(ticket.created_at)}</TableCell>
                    <TableCell>
                      <Button
                        variant="secondary"
                        size="small"
                        onClick={() => setOpenId(ticket.id)}
                        aria-label={`Atender ${ticket.title}`}
                      >
                        Atender
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pagination
            page={page}
            pageCount={Math.ceil((tickets.data?.count ?? 0) / PAGE_SIZE)}
            onPageChange={setPage}
          />
        </>
      )}

      <TicketDialog ticketId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
