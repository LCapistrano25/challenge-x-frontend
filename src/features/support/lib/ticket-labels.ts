import type { BadgeTone } from '@/shared/ui';
import type { SupportTicketPriority, SupportTicketStatus } from '../types';

export const TICKET_STATUS_LABEL: Record<SupportTicketStatus, string> = {
  OPEN: 'Aberto',
  IN_PROGRESS: 'Em atendimento',
  WAITING_USER: 'Aguardando você',
  RESOLVED: 'Resolvido',
  CLOSED: 'Encerrado',
};

/** Visão da organização: quem aguarda é o solicitante, não "você". */
export const ADMIN_TICKET_STATUS_LABEL: Record<SupportTicketStatus, string> = {
  ...TICKET_STATUS_LABEL,
  WAITING_USER: 'Aguardando solicitante',
};

export const TICKET_STATUS_TONE: Record<SupportTicketStatus, BadgeTone> = {
  OPEN: 'brand',
  IN_PROGRESS: 'progress',
  WAITING_USER: 'progress',
  RESOLVED: 'success',
  CLOSED: 'neutral',
};

export const TICKET_PRIORITY_LABEL: Record<SupportTicketPriority, string> = {
  LOW: 'Baixa',
  MEDIUM: 'Média',
  HIGH: 'Alta',
  URGENT: 'Urgente',
};

/** Data e hora curtas em pt-BR (ex.: 10/11/2026 14:00). */
export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}
