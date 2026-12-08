import { usePageHeader } from '@/shared/lib/page-header';
import { usePublicSite } from '@/shared/lib/public-site';
import { LegalDocumentBody } from '../components/LegalDocumentBody';
import { PRIVACY_POLICY } from '../content/privacy-policy';
import { TERMS_OF_USE } from '../content/terms-of-use';
import { PublicPageHero } from '../landing/PublicPageHero';
import type { LegalDocument } from '../types';
import site from '../landing/Landing.module.css';

/** Visitante: faixa de abertura do Painel Público (h1); logado: o h1 vem do cabeçalho do perfil. */
function LegalPage({ document }: { document: LegalDocument }) {
  usePageHeader(document.title, document.subtitle);
  const publicSite = usePublicSite();
  const body = <LegalDocumentBody document={document} />;
  return publicSite ? (
    <>
      <PublicPageHero eyebrow="Documentos" title={document.title} lead={document.subtitle} />
      <div className={site.pageBody}>{body}</div>
    </>
  ) : (
    body
  );
}

export const TermsOfUsePage = () => <LegalPage document={TERMS_OF_USE} />;
export const PrivacyPolicyPage = () => <LegalPage document={PRIVACY_POLICY} />;
