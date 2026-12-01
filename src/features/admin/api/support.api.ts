import { http } from '@/shared/lib/http';
import type { Paginated } from '@/shared/types/api';
import type { SupportTicket, SupportTicketPriority, SupportTicketStatus } from '@/features/support';

/** SupportTicketAdmin */
export interface SupportTicketAdmin extends SupportTicket {
  requester: { user_id: number; name: string; email: string; role: string };
  assigned_to: { user_id: number; name: string } | null;
}

/** SupportTicketAdminUpdate (ao menos um campo). */
export interface SupportTicketAdminUpdate {
  status?: SupportTicketStatus;
  priority?: SupportTicketPriority;
  support_response?: string | null;
  assigned_to?: number | null;
}

export interface AdminTicketsQuery {
  status?: SupportTicketStatus;
  priority?: SupportTicketPriority;
  search?: string;
  page?: number;
  page_size?: number;
}

/** GET /api/admin/support/tickets — supportAdminListTickets. */
export async function fetchAdminTickets(params: AdminTicketsQuery) {
  const { data } = await http.get<Paginated<SupportTicketAdmin>>('/api/admin/support/tickets', {
    params,
  });
  return data;
}

/** GET /api/admin/support/tickets/{ticket_id} */
export async function fetchAdminTicket(ticketId: string) {
  const { data } = await http.get<SupportTicketAdmin>(`/api/admin/support/tickets/${ticketId}`);
  return data;
}

/** PATCH /api/admin/support/tickets/{ticket_id} — atender chamado (PROPOSTO, P-06). */
export async function updateAdminTicket(ticketId: string, input: SupportTicketAdminUpdate) {
  const { data } = await http.patch<SupportTicketAdmin>(
    `/api/admin/support/tickets/${ticketId}`,
    input,
  );
  return data;
}
