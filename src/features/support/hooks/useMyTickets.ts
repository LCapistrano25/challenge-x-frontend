import { useQuery } from '@tanstack/react-query';
import { fetchMyTicket, fetchMyTickets } from '../api/support.api';
import { supportTicketsKey } from './useCreateSupportTicket';

export function useMyTickets(page: number) {
  return useQuery({
    queryKey: [...supportTicketsKey, { page }],
    queryFn: () => fetchMyTickets({ page }),
  });
}

export function useMyTicket(ticketId: string | null) {
  return useQuery({
    queryKey: [...supportTicketsKey, 'detail', ticketId],
    queryFn: () => fetchMyTicket(ticketId!),
    enabled: ticketId !== null,
  });
}
