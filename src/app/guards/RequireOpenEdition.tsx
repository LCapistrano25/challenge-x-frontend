import { Outlet } from 'react-router-dom';
import { NoOpenEdition } from '@/features/public-panel';
import { useStudentDashboard } from '@/features/teams';

/** Sem edição aberta o painel do aluno vem vazio: não é falta de equipe. */
export function RequireOpenEdition() {
  const dashboard = useStudentDashboard();

  if (dashboard.data?.edition === null) return <NoOpenEdition />;

  return <Outlet />;
}
