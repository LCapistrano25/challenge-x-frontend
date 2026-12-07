import { createContext, useContext } from 'react';

/**
 * `true` quando a página abre na moldura institucional do visitante (Painel Público). As telas
 * públicas compartilhadas (vitrine, acervo, detalhe) usam isso para trocar só a apresentação;
 * logado, o usuário continua vendo-as dentro do layout do próprio perfil.
 */
export const PublicSiteContext = createContext(false);

export const usePublicSite = () => useContext(PublicSiteContext);
