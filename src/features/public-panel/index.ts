import { lazy } from 'react';
export { PublicHomePage } from './pages/PublicHomePage';
export { ProjectShowcasePage } from './pages/ProjectShowcasePage';
export { HistoricArchivePage } from './pages/HistoricArchivePage';
export { TermsOfUsePage, PrivacyPolicyPage } from './pages/LegalPages';
export { EditionHero } from './components/EditionHero';
export { editionLabel } from './lib/edition';
export { NewsList } from './components/NewsList';
export { HelpResources } from './components/HelpResources';
export { StageTimeline } from './components/StageTimeline';
export { ProjectCard, ProjectHighlights } from './components/ProjectCard';
export { ProjectCarousel } from './components/ProjectCarousel';

export {
  useCurrentEdition,
  usePublicProjects,
  usePublicProject,
  useCourses,
  useClosedEditions,
  useEditionWinners,
  publicKeys,
} from './hooks/usePublicPanel';

export {
  fetchCurrentEdition,
  fetchPublicProjects,
  fetchPublicProject,
  fetchCourses,
  fetchClosedEditions,
  fetchEditionWinners,
} from './api/public.api';

export { NEWS } from './content/news';

export type {
  NewsItem,
  PublicChallenge,
  ProjectCanvasBlock,
  PublicDeliverableLink,
  PublicEdition,
  PublicEditionListItem,
  PublicProject,
  PublicProjectDetail,
  PublicProjectMember,
  PublicProjectsQuery,
  PublicSdg,
  Winner,
} from './types';
export { NoOpenEdition } from './components/NoOpenEdition';
export { PublicSite } from './landing/PublicSite';
export { publicSiteClasses } from './landing/site-classes';
export { PublicPageHero } from './landing/PublicPageHero';
export { projectCardLayout } from './components/project-card-layout';
export { BRAND_X_PATH } from './landing/BrandMark';
export { BrandMark } from './landing/BrandMark';
export { supportsWebGL } from './landing/scene/supportsWebGL';
// Three.js fica num chunk próprio: quem usa a cena a carrega só quando precisa.
export const ConstellationScene = lazy(() => import('./landing/scene/ConstellationScene'));
