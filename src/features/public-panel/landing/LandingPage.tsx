import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useCurrentEdition } from '../hooks/usePublicPanel';
import { AboutSection } from './sections/AboutSection';
import { FinalCta } from './sections/FinalCta';
import { HeroSection } from './sections/HeroSection';
import { HowItWorksSection } from './sections/HowItWorksSection';
import { ProjectsSection } from './sections/ProjectsSection';
import { RulesSection } from './sections/RulesSection';

/** Leva até a seção de "/#secao" (links da navbar vindos de outras páginas). */
function useScrollToHash() {
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    // Vindo de outra página, a seção (e a restauração de rolagem do router) chega depois:
    // tenta por até ~2 s, até a seção existir.
    // Repete até a seção ficar no topo: a restauração de rolagem pode desfazer a primeira.
    let tries = 0;
    const id = window.setInterval(() => {
      const target = document.getElementById(decodeURIComponent(hash.slice(1)));
      const settled = target && Math.abs(target.getBoundingClientRect().top) < 4;
      if (settled || ++tries > 20) {
        window.clearInterval(id);
        return;
      }
      target?.scrollIntoView({ behavior: 'instant' });
    }, 100);
    return () => window.clearInterval(id);
  }, [hash]);
}

/**
 * Painel Público (RF44/RF45): landing institucional do Desafio X para quem não está logado.
 * A navbar, o rodapé e o <main> vêm da moldura PublicSite.
 */
export function LandingPage() {
  useScrollToHash();
  const edition = useCurrentEdition();
  const data = edition.data ?? null;

  return (
    <>
      <HeroSection edition={data} loading={edition.isLoading} />
      <AboutSection />
      <HowItWorksSection
        stages={data?.stages ?? []}
        loading={edition.isLoading}
        failed={Boolean(edition.error)}
        noEdition={edition.data === null}
        onRetry={() => void edition.refetch()}
      />
      <ProjectsSection />
      <RulesSection regulationUrl={data?.regulation_url ?? null} />
      <FinalCta />
    </>
  );
}
