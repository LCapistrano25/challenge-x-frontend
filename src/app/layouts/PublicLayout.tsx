import { Navigate, useLocation } from 'react-router-dom';
import { hasPendingMicrosoftOAuthState, needsProfile, needsTerms, useAuth } from '@/features/auth';
import { PublicSite } from '@/features/public-panel';
import { NAV_ITEMS, ROLE_AREA } from '@/app/config/navigation';
import { AppLayout } from './AppLayout';

/**
 * Páginas públicas (vitrine, acervo, painel). Quem está logado continua vendo o layout
 * do próprio perfil — a barra lateral não muda ao abrir "Projetos" ou "Acervo". O visitante
 * vê o Painel Público com a moldura institucional (PublicSite), assim como quem ainda tem
 * cadastro ou aceite dos termos pendente (abre /termos e /privacidade antes de entrar).
 */
export function PublicLayout() {
  const { user } = useAuth();
  const location = useLocation();

  // Quando o Entra ID redireciona para a raiz (ex.: http://localhost:5173/?code=...&state=...),
  // encaminha o retorno OAuth para a tela de callback antes de renderizar a vitrine pública.
  if (location.pathname === '/' && location.search) {
    const params = new URLSearchParams(location.search);
    const hasOAuthCode = params.has('code') && params.has('state');
    const hasOAuthError =
      params.has('error') && (params.has('state') || hasPendingMicrosoftOAuthState());
    if (hasOAuthCode || hasOAuthError) {
      return <Navigate to={`/auth/microsoft/callback${location.search}`} replace />;
    }
  }

  if (user && !needsProfile(user) && !needsTerms(user)) {
    return <AppLayout area={ROLE_AREA[user.role]} nav={NAV_ITEMS[user.role]} />;
  }

  // Visitante: todo o Painel Público (home, vitrine, detalhe e acervo) usa a moldura
  // institucional da landing, com navbar e rodapé próprios.
  return (
    <>
      <a href="#conteudo" className="skip-link">
        Pular para o conteúdo
      </a>
      <PublicSite />
    </>
  );
}
