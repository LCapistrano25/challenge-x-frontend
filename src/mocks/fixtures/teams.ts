/**
 * Equipes simuladas para "Encontre sua equipe" (task #10), no formato de docs/api/openapi.yaml.
 */
import type { Invitation, JoinRequest, TeamListing, TeamProjectSummary } from '@/features/teams';
import type { CourseSummary } from '@/shared/types/api';

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY).toISOString();

const ES: CourseSummary = { id: 1, name: 'Engenharia de Software' };
const AGRO: CourseSummary = { id: 2, name: 'Agronomia' };
const ARQ: CourseSummary = { id: 5, name: 'Arquitetura' };
const SI: CourseSummary = { id: 6, name: 'Sistemas de Informação' };
const AMB: CourseSummary = { id: 7, name: 'Engenharia Ambiental' };
const ADM: CourseSummary = { id: 8, name: 'Administração' };
const PSI: CourseSummary = { id: 3, name: 'Psicologia' };

const WATER_PROJECT: TeamProjectSummary = {
  title: 'Monitoramento inteligente do consumo de água',
  summary: 'Sensores de baixo custo e um painel web.',
  objective: 'Reduzir em 20% o desperdício de água.',
  challenge: {
    id: 15,
    description: 'Propor uma solução para reduzir o desperdício de água.',
    course: ES,
    sdg: { id: 6, number: 6, title: 'Água potável e saneamento' },
  },
  category: { id: 2, name: 'Protótipos e Artefatos' },
  problem: 'A rede perde água sem que ninguém perceba o vazamento.',
  methodology: 'Instalar sensores, coletar dados toda semana e ajustar o painel.',
  target_audience: 'Moradores e síndicos do bairro.',
  location: 'Campus Sul',
  advisor_name: 'Profa. Ana Lima',
  reference_url: 'https://exemplo.org/monitoramento-de-agua',
};

/** Equipe da edição com o total de integrantes; `available_slots` sai do limite (6). */
export interface MockTeam extends Omit<TeamListing, 'available_slots'> {
  created_at: string;
}

export const MOCK_MAX_MEMBERS = 6;

export function buildMockTeams(): MockTeam[] {
  return [
    {
      id: 21,
      name: 'Raízes do Futuro',
      code: 'DX27-RF21',
      member_count: 4,
      courses: [AGRO, ES],
      wanted_courses: [ARQ, SI],
      project: WATER_PROJECT,
      leader: { name: 'Marina Rocha', course: AGRO },
      created_at: daysAgo(1),
    },
    {
      id: 22,
      name: 'Cidade em Rede',
      code: 'DX27-CR22',
      member_count: 5,
      courses: [ARQ, SI],
      wanted_courses: [],
      project: null,
      leader: { name: 'Pedro Alves', course: ARQ },
      created_at: daysAgo(2),
    },
    {
      id: 23,
      name: 'EcoLab',
      code: 'DX27-EL23',
      member_count: 3,
      courses: [AMB, ADM],
      wanted_courses: [PSI],
      // Desafio escolhido, dados do projeto ainda em branco: só o desafio aparece.
      project: {
        ...WATER_PROJECT,
        title: '',
        summary: '',
        objective: '',
        category: null,
        problem: '',
        methodology: '',
        target_audience: '',
        location: '',
        advisor_name: '',
        reference_url: '',
      },
      leader: { name: 'Luiza Costa', course: AMB },
      created_at: daysAgo(3),
    },
    {
      // Lotada: não aparece em GET /api/teams (só equipes com vagas).
      id: 24,
      name: 'Mente em Foco',
      code: 'DX27-MF24',
      member_count: 6,
      courses: [PSI, ES],
      wanted_courses: [],
      project: null,
      leader: { name: 'Carla Nunes', course: PSI },
      created_at: daysAgo(4),
    },
  ];
}

export const toTeamListing = (team: MockTeam): TeamListing => ({
  id: team.id,
  name: team.name,
  code: team.code,
  member_count: team.member_count,
  available_slots: Math.max(0, MOCK_MAX_MEMBERS - team.member_count),
  courses: team.courses,
  wanted_courses: team.wanted_courses,
  leader: team.leader,
  project: team.project,
});

/** Aluno simulado sem equipe (login: sem-equipe@exemplo.com). */
export const STUDENT_WITHOUT_TEAM = {
  user_id: '00000000-0000-4000-8000-000000000005',
  name: 'João Silva',
  course: ES,
};

/** Solicitação já enviada para a EcoLab (Figma: "Solicitação enviada"). */
export function buildMockJoinRequests(): JoinRequest[] {
  return [
    {
      id: 301,
      team: {
        id: 23,
        name: 'EcoLab',
        code: 'DX27-EL23',
        project: buildMockTeams().find((team) => team.id === 23)!.project,
      },
      student: STUDENT_WITHOUT_TEAM,
      status: 'PENDING',
      message: '',
      created_at: daysAgo(1),
      responded_at: null,
    },
  ];
}

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

/**
 * Convites recebidos pelo aluno sem equipe (Figma 551:11786: Raízes do Futuro e Cidade em Rede).
 */
export function buildReceivedInvitations(): Invitation[] {
  const teams = buildMockTeams();
  return [21, 22].map((teamId, index) => {
    const team = teams.find((t) => t.id === teamId)!;
    return {
      id: 401 + index,
      team: { id: team.id, name: team.name, code: team.code },
      student: { user_id: STUDENT_WITHOUT_TEAM.user_id, name: STUDENT_WITHOUT_TEAM.name },
      status: 'PENDING',
      message: '',
      created_at: index === 0 ? hoursAgo(2) : daysAgo(1),
      responded_at: null,
      leader: team.leader,
      expires_at: null,
    };
  });
}
