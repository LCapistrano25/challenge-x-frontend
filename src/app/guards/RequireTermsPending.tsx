import { Navigate, Outlet } from 'react-router-dom';
import { homePathFor, needsProfile, needsTerms, useAuth } from '@/features/auth';
import { Spinner } from '@/shared/ui';

/** Só abre a tela de aceite quem tem o aceite pendente; o primeiro acesso vem antes. */
export function RequireTermsPending() {
  const { user, isLoading } = useAuth();

  if (isLoading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;
  if (needsProfile(user) || !needsTerms(user)) return <Navigate to={homePathFor(user)} replace />;

  return <Outlet />;
}
