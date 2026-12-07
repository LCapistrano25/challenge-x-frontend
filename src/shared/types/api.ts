/**
 * Tipos compartilhados do contrato da API (docs/api/openapi.yaml → components/schemas).
 * Mantêm os nomes de campos da API (snake_case). Tipos de um único domínio ficam na feature.
 */

/** Envelope de listas paginadas (PaginatedXxx). */
export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export type EditionStatus = 'SETUP' | 'PUBLISHED' | 'IN_PROGRESS' | 'CLOSED';

/** EditionSummary */
export interface EditionSummary {
  id: number;
  year: number;
  semester: 1 | 2;
  name: string | null;
  status: EditionStatus;
}

/** CourseSummary */
export interface CourseSummary {
  id: number;
  name: string;
}

/** SdgSummary (ODS) */
export interface SdgSummary {
  id: number;
  number: number;
  title: string;
}

/** StageType (enum StageKind). */
export type StageType = 'FORMATION' | 'SUBMISSION' | 'FINAL';

/** Status derivado das datas da etapa (RF44). */
export type PhaseStatus = 'UPCOMING' | 'OPEN' | 'FINISHED';

/** StageVideo — vídeo de orientação da etapa; o link é http ou https. */
export interface StageVideo {
  title: string;
  url: string;
}

/** StageSchedule */
export interface StageSchedule {
  id: number;
  order: number;
  name: string;
  /** O que a etapa pede na entrega; vazio quando o admin não escreveu (#399). */
  description: string;
  kind: StageType;
  /** ISO 8601 */
  starts_at: string;
  /** ISO 8601 */
  ends_at: string;
  /** ISO 8601; fim da janela de avaliação. */
  evaluation_ends_at: string | null;
  scored: boolean;
  /** Decimal em texto, ex.: "3.00". */
  max_score: string | null;
  phase_status: PhaseStatus;
  /** Orientações em vídeo; vazia quando não há. */
  videos: StageVideo[];
}

/** Error — formato padrão de erro da API (P-37). Regras de negócio violadas respondem 409. */
export interface ApiErrorBody {
  error: {
    /** Código estável, em snake_case (ex.: formation_closed, team_full). */
    code: string;
    message: string;
    /** Em erros de validação: campo → lista de mensagens. */
    details: Record<string, unknown> | null;
  };
}
