export { ProjectDetailPage } from './pages/ProjectDetailPage';
export { ProjectRegistrationPage } from './pages/ProjectRegistrationPage';
export { TeamProjectPage } from './pages/TeamProjectPage';
export { ProjectHistory } from './components/ProjectHistory';
export { ProjectSummaryCard } from './components/ProjectSummaryCard';
export { StageStatusTag } from './components/StageStatusTag';
export { TeamResponsibleCard } from './components/TeamResponsibleCard';
export { StructuredContent } from './components/StructuredContent';
export { useTeamProject, teamProjectKey } from './hooks/useProjectRegistration';
export { useProjectDeliverables, projectDeliverablesKey } from './hooks/useProjectDeliverables';
export { CANVAS_BLOCKS, isLegacyCanvas } from './lib/canvas';
export {
  STAGE_STATUS_LABEL,
  STAGE_STATUS_TONE,
  describeFormats,
  describeRequirements,
  formatDateAtTime,
  formatDateBR,
  formatDeadline,
  formatFileSize,
  getStageView,
  gradedStageIds,
  isStructuredItem,
  parseFormats,
  stagePosition,
} from './lib/deliverables';
export type { StageTone, StageView, StageViewStatus } from './lib/deliverables';
export {
  EDIT_PROJECT_PATH,
  TEAM_PROJECT_PATH,
  deliveryConfirmationPath,
  describeProjectContext,
  describeResponsibles,
  submitDeliveryPath,
} from './lib/team-project';
export type {
  CanvasContent,
  LegacyCanvasContent,
  CategoryRef,
  DeliverableField,
  DeliverableFieldType,
  DeliverableItem,
  DeliverableReview,
  DeliverableStatus,
  DeliverableVersion,
  ReceiptSummary,
  StageDeliverable,
  SwotContent,
  ChallengeSummary,
  EligibleChallenge,
  Project,
  ProjectCategory,
  ProjectCategoryInput,
  ProjectChallengeInput,
  ProjectDetails,
  ProjectDetailsInput,
  ProjectDraft,
  ProjectOptions,
  ProjectRevision,
  ProjectStatus,
  ProjectTextField,
  ProjectWrite,
} from './types';
