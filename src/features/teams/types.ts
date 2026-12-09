import type { CourseSummary, EditionSummary, SdgSummary, StageSchedule } from '@/shared/types/api';

/**
 * Tipos do domínio de equipes, espelhando docs/api/openapi.yaml (snake_case).
 * StudentDashboard é PROPOSTO (P-23): confirme com o back-end antes de depender de campos novos.
 */

export type MemberRole = 'LEADER' | 'MEMBER';
export type TeamStatus = 'ACTIVE' | 'DISQUALIFIED' | 'DISBANDED';
/** Apurada no encerramento da formação (RF51). */
export type TeamSituation = 'COMPLETE' | 'INCOMPLETE' | 'REQUIREMENTS_NOT_MET';

/** TeamLeader — líder ativo da equipe. */
export interface TeamLeader {
  name: string;
  course: CourseSummary;
}

/** TeamMember (somente vínculos ativos). */
export interface TeamMember {
  id: number;
  student: {
    user_id: string;
    name: string;
    course: CourseSummary;
    /** Apresentação do aluno; vazia quando não há. Só liderança e integrantes recebem. */
    about?: string;
  };
  role: MemberRole;
  joined_at: string;
}

/** Team */
export interface Team {
  id: number;
  edition_id: number;
  name: string;
  code: string;
  status: TeamStatus;
  situation: TeamSituation | null;
  disqualification_reason: string | null;
  disqualified_at: string | null;
  disqualified_by: number | null;
  /** Preenchido só para o administrador. */
  disqualified_by_name: string | null;
  formation_extended_until?: string | null;
  /** Cursos que a equipe procura (informativo). */
  wanted_courses: CourseSummary[];
  members: TeamMember[];
  created_at: string;
  updated_at: string;
}

export type IncompleteRequirement =
  'MIN_MEMBERS' | 'CHALLENGE_NOT_SELECTED' | 'PROJECT_DATA_MISSING';

export type PendingActionKind =
  | 'INVITATION_RECEIVED'
  | 'JOIN_REQUEST_TO_REVIEW'
  | 'PROJECT_DATA_PENDING'
  | 'CHALLENGE_RESELECTION_REQUIRED'
  | 'DELIVERABLE_PENDING';

/** PendingAction */
export interface PendingAction {
  kind: PendingActionKind;
  description: string;
  reference_id: number | null;
}

export type DeliverableStatus = 'NOT_SUBMITTED' | 'SUBMITTED' | 'NOT_DELIVERED';
export type ScoreStatus = 'PENDING' | 'PARTIAL' | 'FINALIZED';

/** DashboardStage */
export interface DashboardStage {
  stage: StageSchedule;
  deliverable_status: DeliverableStatus | null;
  /** Prazo de envio da equipe, com a prorrogação; nulo sem projeto ou fora de etapa de entrega (#368). */
  team_ends_at: string | null;
  score: { status: ScoreStatus; value: string | null } | null;
}

/** Project (somente os campos usados na home; ver schema Project no openapi). */
export interface DashboardProject {
  id: number;
  title: string;
  summary: string;
  status: string;
  challenge: { id: number; description: string; course: CourseSummary; sdg: SdgSummary } | null;
}

/** StudentDashboard — GET /api/me/dashboard */
export interface StudentDashboard {
  edition: EditionSummary | null;
  team: Team | null;
  is_leader: boolean;
  incomplete_requirements: IncompleteRequirement[];
  project: DashboardProject | null;
  stages: DashboardStage[];
  pending_actions: PendingAction[];
  /** Limites de integrantes da edição vigente. */
  min_members: number | null;
  max_members: number | null;
}

/* --- Formação de equipe (task #10): /api/teams, /api/me/join-requests --- */

/** TeamRef */
export interface TeamRef {
  id: number;
  name: string;
  code: string;
}

/** TeamProjectSummary — resumo do projeto na busca e nos pedidos; sem e-mails, entregas ou notas. */
export interface TeamProjectSummary {
  /** Vazio até a liderança cadastrar os dados. */
  title: string;
  summary: string;
  objective: string;
  challenge: { id: number; description: string; course: CourseSummary; sdg: SdgSummary };
  category: { id: number; name: string } | null;
  /** Dados descritivos; vazios (`""`) quando não preenchidos. Sem e-mail de quem orienta. */
  problem: string;
  methodology: string;
  target_audience: string;
  location: string;
  advisor_name: string;
  reference_url: string;
}

/** JoinRequestTeam — equipe de um pedido de entrada; `project` é nulo sem desafio escolhido. */
export interface JoinRequestTeam extends TeamRef {
  project: TeamProjectSummary | null;
}

/** TeamCreate — POST /api/teams */
export interface TeamCreate {
  /** Contrato: maxLength 150. O Figma limita a 60 caracteres na tela. */
  name: string;
  /** Convites iniciais exigidos na criação da equipe (entre min_members - 1 e max_members - 1). */
  invitations: InvitationCreate[];
}

/** TeamListing — item de GET /api/teams (equipes com vagas). */
export interface TeamListing {
  id: number;
  name: string;
  code: string;
  member_count: number;
  available_slots: number;
  courses: CourseSummary[];
  wanted_courses: CourseSummary[];
  leader: TeamLeader | null;
  project: TeamProjectSummary | null;
}

export type RequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

/** JoinRequest — solicitação de entrada em equipe. */
export interface JoinRequest {
  id: number;
  team: JoinRequestTeam;
  student: {
    user_id: string;
    name: string;
    course: CourseSummary;
    /** Apresentação do aluno; vazia quando não há. Visível só à liderança. */
    about?: string;
  };
  status: RequestStatus;
  /** Recado do aluno para o líder; vazio quando não há (#399). */
  message: string;
  created_at: string;
  responded_at: string | null;
}

/** Parâmetros de GET /api/teams (Search, Page, PageSize). */
export interface AvailableTeamsParams {
  search?: string;
  page?: number;
  page_size?: number;
}

/* --- Minha equipe (task #11): convites, solicitações, liderança e saída --- */

export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';

/** UserSummary */
export interface UserSummary {
  user_id: string;
  name: string;
}

/** InvitationCreate — informe exatamente um entre student_id e email institucional. */
export type InvitationCreate = ({ student_id: number } | { email: string }) & {
  /** Recado opcional para o convidado, até 300 caracteres (#399). */
  message?: string;
};

/** InvitableStudent — sem e-mail, matrícula ou período (LGPD). */
export interface InvitableStudent {
  id: number;
  name: string;
  course: { id: number; name: string };
}

/** Invitation — convite enviado pela equipe. */
export interface Invitation {
  id: number;
  team: TeamRef;
  student: UserSummary;
  status: InvitationStatus;
  /** Recado do líder para o convidado; vazio quando não há (#399). */
  message: string;
  created_at: string;
  responded_at: string | null;
  leader: TeamLeader | null;
  /** Prazo para responder; só em convite PENDING. */
  expires_at: string | null;
  /** Fora do contrato: preenchidos no front a partir de GET /api/teams?search={código}. */
  team_courses?: CourseSummary[];
  available_slots?: number | null;
}

/** InvitationResponse — POST /api/invitations/{id}/respond */
export interface InvitationResponse {
  status: 'ACCEPTED' | 'DECLINED';
}

/** JoinRequestDecision — POST /api/join-requests/{id}/respond */
export interface JoinRequestDecision {
  status: 'APPROVED' | 'REJECTED';
}

/** LeadershipRequest — pedido para assumir a liderança de equipe sem líder (RF28). */
export interface LeadershipRequest {
  id: number;
  team: TeamRef;
  requester: UserSummary;
  justification: string;
  status: RequestStatus;
  teacher: UserSummary | null;
  decision_justification: string | null;
  created_at: string;
  decided_at: string | null;
  /** Quem consulta pode decidir (não considera a situação); para aluno é sempre falso. */
  can_decide: boolean;
  /** Coordenador ativo do curso do desafio; nulo quando não há. */
  coordinator_name: string | null;
  /** Fora do contrato: preenchidos no front a partir de GET /api/teacher/projects. */
  project?: { id: number; title: string } | null;
  course?: string | null;
}

/** LeadershipDecision — POST /api/leadership-requests/{id}/decide (RF28, RF40). */
export interface LeadershipDecision {
  status: 'APPROVED' | 'REJECTED';
  decision_justification: string;
}

/**
 * MemberNote — observação registrada pelo líder sobre um integrante (RF33). O conteúdo só é
 * consultável por professor do curso e admin (RF39, GET /api/teams/{id}/member-notes).
 */
export interface MemberNote {
  id: number;
  member: UserSummary;
  author: UserSummary;
  text: string;
  created_at: string;
}

/**
 * TeacherProjectRow — linha do acompanhamento do professor (RF37,
 * GET /api/teacher/projects). Aqui só usamos a equipe e o curso para listar as equipes dos
 * cursos vinculados; os demais campos seguem o contrato para uso futuro.
 */
export interface TeacherProjectRow {
  project: { id: number; title: string };
  team: TeamRef;
  team_status: TeamStatus;
  challenge_course: { id: number; name: string; slug: string };
  stage: { id: number; name: string; position: number } | null;
  deliverable_status: DeliverableStatus | null;
  evaluation_count: number;
  min_evaluations: number;
  my_evaluation_status: string;
}

/**
 * TeamUpdate — PATCH /api/teams/{team_id}, pela liderança e na formação. `name` é obrigatório;
 * `wanted_course_ids` omitido mantém os cursos, `[]` limpa.
 */
export interface TeamUpdate {
  name: string;
  wanted_course_ids?: number[];
}
