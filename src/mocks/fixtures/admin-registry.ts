import type {
  AdminCourse,
  AdminEdition,
  AdminTeam,
  EditionEvaluator,
  ExternalEvaluator,
} from '@/features/admin';
import { SETUP_EDITION_ID } from './evaluation-setup';

/**
 * Avaliadores externos (task #24), com os dados do Figma. Formatos reais: EditionEvaluator,
 * ExternalEvaluatorAdmin, AdminTeamListItem e Course; convite e atribuições ainda seguem a
 * proposta em docs/api/propostas/editais-e-avaliadores.md.
 */

const ref = (edition: AdminEdition) => ({
  id: edition.id,
  year: edition.year,
  semester: edition.semester,
  name: edition.name,
  status: edition.status,
});

export const ADMIN_COURSES: AdminCourse[] = [
  { id: 1, name: 'Engenharia de Software', term_count: 8, active: true },
  { id: 2, name: 'Ciência da Computação', term_count: 8, active: true },
  { id: 3, name: 'Sistemas de Informação', term_count: 8, active: true },
  { id: 4, name: 'Design Digital', term_count: 6, active: true },
  { id: 5, name: 'Administração', term_count: 8, active: true },
];

export function buildAdminTeams(): AdminTeam[] {
  const team = (id: number, name: string, code: string, project: string): AdminTeam => ({
    id,
    edition_id: SETUP_EDITION_ID,
    name,
    code,
    status: 'ACTIVE',
    situation: 'COMPLETE',
    member_count: 4,
    project: { id: id + 1000, title: project },
  });
  return [
    team(81, 'Conecta', 'CON-27', 'Rede de apoio a cuidadores'),
    team(82, 'Aurora', 'AUR-27', 'Energia solar comunitária'),
    team(83, 'Raízes', 'RAI-27', 'Hortas urbanas nas escolas'),
    team(84, 'Maré', 'MAR-27', 'Monitoramento de enchentes'),
    team(85, 'Trilha', 'TRI-27', 'Mobilidade para o campus'),
  ];
}

interface Person {
  user_id: number;
  name: string;
  email: string;
  institution: string;
  phone: string | null;
  role_title: string | null;
}

const PEOPLE: Person[] = [
  {
    user_id: 501,
    name: 'Ana Ribeiro',
    email: 'ana.ribeiro@saudecoletiva.org',
    institution: 'Instituto Saúde Coletiva',
    phone: '(63) 99901-1001',
    role_title: 'Pesquisadora em saúde coletiva',
  },
  {
    user_id: 502,
    name: 'Bruno Carvalho',
    email: 'bruno@incubadora-to.org',
    institution: 'Incubadora Tocantins',
    phone: null,
    role_title: 'Gestor de inovação',
  },
  {
    user_id: 503,
    name: 'Camila Duarte',
    email: 'camila.duarte@ecoverde.org',
    institution: 'Coletivo EcoVerde',
    phone: null,
    role_title: 'Engenheira ambiental',
  },
  {
    user_id: 504,
    name: 'Diego Martins',
    email: 'diego.martins@techpalmas.com',
    institution: 'TechPalmas',
    phone: '(63) 98822-3344',
    role_title: 'Arquiteto de software',
  },
  {
    user_id: 505,
    name: 'Elisa Nogueira',
    email: 'elisa@designlab.com',
    institution: 'DesignLab Estúdio',
    phone: null,
    role_title: 'Designer de serviços',
  },
  {
    user_id: 506,
    name: 'Fábio Lima',
    email: 'fabio.lima@sebrae-to.org',
    institution: 'Sebrae Tocantins',
    phone: null,
    role_title: 'Consultor de negócios',
  },
  {
    user_id: 507,
    name: 'Giovana Prado',
    email: 'giovana.prado@educa.org',
    institution: 'Rede Educa',
    phone: null,
    role_title: 'Coordenadora pedagógica',
  },
  {
    user_id: 508,
    name: 'Henrique Sales',
    email: 'henrique@prefeitura.to.gov.br',
    institution: 'Secretaria Municipal de Inovação',
    phone: null,
    role_title: 'Analista de políticas públicas',
  },
  // Só no catálogo (para "Vincular avaliador existente").
  {
    user_id: 509,
    name: 'Isabela Torres',
    email: 'isabela.torres@agrotech.com',
    institution: 'AgroTech Cerrado',
    phone: null,
    role_title: 'Pesquisadora em agricultura',
  },
  {
    user_id: 510,
    name: 'João Pedro Alves',
    email: 'joao.alves@fintech.com',
    institution: 'Fintech Norte',
    phone: null,
    role_title: 'Product manager',
  },
];

export const personOf = (userId: number) => PEOPLE.find((person) => person.user_id === userId);

function linked(id: number, person: Person): EditionEvaluator {
  return {
    id,
    edition_id: SETUP_EDITION_ID,
    evaluator: {
      user_id: person.user_id,
      name: person.name,
      email: person.email,
      institution: person.institution,
    },
    course: null,
    created_at: '2026-11-04T13:00:00Z',
    updated_at: '2026-11-08T15:20:00Z',
  };
}

export function buildEditionEvaluators(): EditionEvaluator[] {
  const [ana, bruno, camila, diego, elisa, fabio, giovana, henrique] = PEOPLE as [
    Person,
    Person,
    Person,
    Person,
    Person,
    Person,
    Person,
    Person,
  ];
  return [ana, bruno, camila, diego, elisa, fabio, giovana, henrique].map((person, index) =>
    linked(601 + index, person),
  );
}

/** Catálogo GET /api/admin/external-evaluators a partir dos vínculos atuais. */
export function buildCatalog(
  links: readonly EditionEvaluator[],
  editions: readonly AdminEdition[],
  extra: readonly Person[] = [],
): ExternalEvaluator[] {
  const people = [...PEOPLE, ...extra.filter((p) => !personOf(p.user_id))];
  return people.map((person) => ({
    user_id: person.user_id,
    name: person.name,
    email: person.email,
    active: true,
    institution: person.institution,
    editions: links
      .filter((item) => item.evaluator.user_id === person.user_id)
      .map((item) => ({
        edition: ref(editions.find((edition) => edition.id === item.edition_id)!),
        course: item.course,
      })),
    created_at: '2026-10-01T12:00:00Z',
    updated_at: '2026-10-01T12:00:00Z',
  }));
}

export type CatalogPerson = Person;
