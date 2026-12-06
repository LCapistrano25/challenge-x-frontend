import type { CourseSummary, SdgSummary, StageSchedule } from '@/shared/types/api';

/**
 * Tipos do domínio de projetos, espelhando docs/api/openapi.yaml (snake_case).
 */

export type ProjectStatus =
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'DISQUALIFIED'
  | 'SUBMITTED'
  | 'UNDER_EVALUATION'
  | 'APPROVED'
  | 'REJECTED';

/** ChallengeSummary — o desafio traz o curso e a ODS do projeto (RF05, RF29). */
export interface ChallengeSummary {
  id: number;
  description: string;
  course: CourseSummary;
  sdg: SdgSummary;
}

/** CategoryRef */
export interface CategoryRef {
  id: number;
  name: string;
}

/** Dados descritivos do projeto: opcionais para a liderança, "" quando em branco. */
export interface ProjectDetails {
  problem: string;
  methodology: string;
  target_audience: string;
  location: string;
  advisor_name: string;
  advisor_email: string;
  reference_url: string;
}

/** Project — GET /api/teams/{team_id}/project */
export interface Project extends ProjectDetails {
  id: number;
  team_id: number;
  edition_id: number;
  challenge: ChallengeSummary | null;
  category: CategoryRef | null;
  title: string;
  summary: string;
  objective: string;
  status: ProjectStatus;
  /** Quando a liderança aceitou a declaração do projeto (#418); nulo enquanto não houver. */
  declaration_accepted_at: string | null;
  /** Até quando os textos podem ser editados; nulo quando fechado. */
  details_editable_until: string | null;
  courses: CourseSummary[];
  created_at: string;
  updated_at: string;
  updated_by?: { user_id: string; name: string } | null;
}

/** ProjectTextField — textos que entram no histórico. */
export type ProjectTextField = 'title' | 'summary' | 'objective' | keyof ProjectDetails;

/** ProjectRevision — item de GET /api/projects/{project_id}/revisions. */
export interface ProjectRevision {
  id: number;
  edited_by: { user_id: string; name: string };
  created_at: string;
  changes: { field: ProjectTextField; previous: string; current: string }[];
}

/** Passo 1: PUT /api/teams/{team_id}/project/challenge (RF29). */
export interface ProjectChallengeInput {
  challenge_id: number;
}

/** Passo 2: PUT /api/teams/{team_id}/project/details (RF30). */
export interface ProjectDetailsInput extends ProjectDetails {
  title: string;
  summary: string;
  objective?: string;
  /** Obrigatório (`true`) enquanto o projeto não tiver a declaração registrada. */
  accept_declaration?: boolean;
}

/** Passo 3: PUT /api/teams/{team_id}/project/category (RF30, RF49). */
export interface ProjectCategoryInput {
  category_id: number;
}

/** Dados combinados do formulário para salvar os passos em ordem. */
export interface ProjectWrite extends ProjectDetails {
  accept_declaration?: boolean;
  challenge_id: number;
  category_id: number;
  title: string;
  summary: string;
  objective: string;
}

export interface ProjectDraft extends Partial<ProjectDetails> {
  challenge_id?: number | null;
  category_id?: number | null;
  title?: string | null;
  summary?: string | null;
  objective?: string | null;
}

/** Item de ProjectOptions.challenges (PublicChallenge). */
export type EligibleChallenge = ChallengeSummary;

/** Item de ProjectOptions.categories. */
export interface ProjectCategory {
  id: number;
  name: string;
  description: string | null;
}

/** ProjectOptions — GET /api/teams/{team_id}/project/options */
export interface ProjectOptions {
  challenges: EligibleChallenge[];
  categories: ProjectCategory[];
}

/* --- Entregas por etapa (task #13 + Canvas/SWOT): GET /api/projects/{project_id}/deliverables --- */

/** FieldType */
export type DeliverableFieldType = 'LINK' | 'FILE' | 'CANVAS' | 'SWOT' | 'TEXT';

/** DeliverableStatus — derivado (RF31, P-27): Não enviada, Enviada, Não entregue. */
export type DeliverableStatus = 'NOT_SUBMITTED' | 'SUBMITTED' | 'NOT_DELIVERED';

/** CanvasContent — 6 blocos obrigatórios do Business Model Canvas (envio e leitura). */
export interface CanvasContent {
  value_propositions: string;
  target_audience: string;
  channels_relationships: string;
  key_activities_resources: string;
  key_partnerships: string;
  costs_sustainability: string;
}

/** LegacyCanvasContent — formato antigo de 9 blocos: só leitura, de entregas já enviadas. */
export interface LegacyCanvasContent {
  customer_segments: string;
  value_propositions: string;
  channels: string;
  customer_relationships: string;
  revenue_streams: string;
  key_resources: string;
  key_activities: string;
  key_partnerships: string;
  cost_structure: string;
}

/** SwotContent — 4 quadrantes com 1 a 20 textos cada. */
export interface SwotContent {
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  threats: string[];
}

/** DeliverableField — campo exigido na entrega da etapa. */
export interface DeliverableField {
  id: number;
  kind: DeliverableFieldType;
  label: string;
  required: boolean;
  /** Formatos permitidos (somente FILE), ex.: "pdf,zip". */
  formats: string | null;
  max_size_mb: number | null;
}

/** DeliverableItem — conteúdo de um campo numa versão enviada. */
export interface DeliverableItem {
  id: number;
  field_id: number | null;
  type: DeliverableFieldType;
  link: string | null;
  file_url: string | null;
  file_name: string | null;
  size_bytes: number | null;
  content?: CanvasContent | LegacyCanvasContent | SwotContent | null;
  /** Texto do campo TEXT (#399); nulo nos demais tipos. */
  text?: string | null;
}

/** ReceiptSummary — comprovante gerado a cada envio. */
export interface ReceiptSummary {
  verification_code: string;
  file_url: string | null;
  generated_at: string;
}

/** DeliverableVersion — versão imutável da entrega. */
export interface DeliverableVersion {
  id: number;
  number: number;
  submitted_by: { user_id: string; name: string };
  submitted_at: string;
  notes: string | null;
  items: DeliverableItem[];
  receipt: ReceiptSummary | null;
}

export interface DeliverableReview {
  status: 'APPROVED' | 'CHANGES_REQUESTED';
  version_id: number;
  comment: string | null;
  resubmission_deadline: string | null;
  reviewed_at: string;
}

/** StageDeliverable — item de GET /api/projects/{project_id}/deliverables. */
export interface StageDeliverable {
  stage: StageSchedule;
  fields: DeliverableField[];
  status: DeliverableStatus;
  /** Prazo de envio da equipe: fim da etapa ou a prorrogação concedida, o que for maior (#368). */
  team_ends_at: string;
  official_version_id: number | null;
  versions: DeliverableVersion[];
  review?: DeliverableReview | null;
}
