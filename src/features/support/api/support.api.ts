import { http } from '@/shared/lib/http';
import type { Paginated } from '@/shared/types/api';
import type { SupportTicket, SupportTicketCreate, SupportTicketStatus } from '../types';

/**
 * POST /api/support/tickets — supportCreateTicket (RFXX, x-status: proposed, P-06/P-09/P-10/P-11).
 * Abre um chamado em nome do usuário autenticado (STUDENT ou TEACHER). Status inicial OPEN.
 */
export async function createSupportTicket(input: SupportTicketCreate): Promise<SupportTicket> {
  const { data } = await http.post<SupportTicket>('/api/support/tickets', input);
  return data;
}

/** GET /api/support/tickets — supportListMyTickets (chamados do usuário autenticado). */
export async function fetchMyTickets(params: { status?: SupportTicketStatus; page?: number } = {}) {
  const { data } = await http.get<Paginated<SupportTicket>>('/api/support/tickets', { params });
  return data;
}

/** GET /api/support/tickets/{ticket_id} — supportGetMyTicket. */
export async function fetchMyTicket(ticketId: string): Promise<SupportTicket> {
  const { data } = await http.get<SupportTicket>(`/api/support/tickets/${ticketId}`);
  return data;
}
