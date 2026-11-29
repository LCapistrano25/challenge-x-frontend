import { getApiError } from '@/shared/lib/api-error';

/** Mensagem do erro padrão da API ({error:{code,message}}) ou o texto genérico da tela. */
export function apiMessage(error: unknown, fallback: string) {
  return getApiError(error)?.message || fallback;
}
