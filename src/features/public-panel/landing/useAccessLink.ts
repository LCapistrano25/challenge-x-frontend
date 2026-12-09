import { homePathFor, needsProfile, needsTerms, useAuth } from '@/features/auth';

/** Quem já está logado com cadastro ou aceite pendente vai direto à pendência, não ao login. */
export function useAccessLink(): { to: string; label: string } {
  const { user } = useAuth();
  if (user && needsProfile(user)) return { to: homePathFor(user), label: 'Concluir cadastro' };
  if (user && needsTerms(user)) return { to: homePathFor(user), label: 'Aceitar os termos' };
  return { to: '/login', label: 'Entrar' };
}
