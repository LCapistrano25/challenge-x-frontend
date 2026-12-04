/**
 * Mocks da gestão de usuários e dos chamados (administração), no formato de
 * docs/api/openapi.yaml. Estado reiniciado nos testes.
 */
import { http, HttpResponse } from 'msw';
import type { AdminUser, SupportTicketAdmin } from '@/features/admin';

const edition = {
  id: 3,
  year: 2026,
  semester: 1 as const,
  name: 'Desafio X 2026/1',
  status: 'IN_PROGRESS' as const,
};
const course = { id: 1, name: 'Engenharia de Software' };
const stamp = '2026-10-22T16:00:00Z';

function buildUsers(): Record<string, AdminUser[]> {
  return {
    students: [
      {
        user_id: 42,
        name: 'Maria Souza',
        email: 'maria.souza@alunos.universidade.edu.br',
        active: true,
        registration_number: '202600123',
        course,
        term: 4,
        created_at: stamp,
        updated_at: stamp,
      },
      {
        user_id: 43,
        name: 'João Lima',
        email: 'joao.lima@alunos.universidade.edu.br',
        active: false,
        registration_number: '202600124',
        course: { id: 2, name: 'Ciência da Computação' },
        term: 2,
        created_at: stamp,
        updated_at: stamp,
      },
    ],
    'external-evaluators': [
      {
        user_id: 60,
        name: 'Ana Ribeiro',
        email: 'avaliador@instituicao.com',
        active: true,
        institution: 'Instituto Tecnológico do Tocantins',
        editions: [{ edition, course }],
        created_at: stamp,
        updated_at: stamp,
      },
    ],
  };
}

function buildTickets(): SupportTicketAdmin[] {
  return [
    {
      id: 'b3c1f6a2-0000-4000-8000-000000000001',
      title: 'Matrícula incorreta',
      description: 'Minha matrícula aparece com um dígito errado.',
      status: 'OPEN',
      priority: 'MEDIUM',
      support_response: null,
      responded_at: null,
      created_at: '2026-11-10T14:00:00Z',
      updated_at: '2026-11-10T14:00:00Z',
      resolved_at: null,
      requester: {
        user_id: 42,
        name: 'Maria Souza',
        email: 'maria.souza@alunos.universidade.edu.br',
        role: 'STUDENT',
      },
      assigned_to: null,
    },
  ];
}

let users = buildUsers();
let tickets = buildTickets();

export function resetAdminOpsMock() {
  users = buildUsers();
  tickets = buildTickets();
}

const notFound = (message: string) =>
  HttpResponse.json({ error: { code: 'not_found', message, details: null } }, { status: 404 });

const page = <T>(results: T[]) => ({ count: results.length, next: null, previous: null, results });

const matches = (text: string, search: string | null) =>
  !search || text.toLowerCase().includes(search.toLowerCase());

export const adminOpsHandlers = [
  http.get('*/api/admin/:kind', ({ params, request }) => {
    const list = users[String(params.kind)];
    if (!list) return undefined; // outras rotas /api/admin/* seguem para os handlers delas
    const url = new URL(request.url);
    const active = url.searchParams.get('active');
    const courseId = url.searchParams.get('course_id');
    return HttpResponse.json(
      page(
        list.filter(
          (u) =>
            matches(`${u.name} ${u.email}`, url.searchParams.get('search')) &&
            (active === null || String(u.active) === active) &&
            (!courseId || ('course' in u && String(u.course.id) === courseId)),
        ),
      ),
    );
  }),
  http.get('*/api/admin/:kind/:userId', ({ params }) => {
    const list = users[String(params.kind)];
    if (!list) return undefined;
    const user = list.find((u) => u.user_id === Number(params.userId));
    return user ? HttpResponse.json(user) : notFound('Usuário não encontrado.');
  }),
  http.patch('*/api/admin/:kind/:userId', async ({ params, request }) => {
    const list = users[String(params.kind)];
    if (!list) return undefined;
    const index = list.findIndex((u) => u.user_id === Number(params.userId));
    if (index < 0) return notFound('Usuário não encontrado.');
    const body = (await request.json()) as Record<string, unknown>;
    if (
      body.registration_number &&
      list.some(
        (u) =>
          'registration_number' in u &&
          u.registration_number === body.registration_number &&
          u.user_id !== list[index]!.user_id,
      )
    ) {
      return HttpResponse.json(
        {
          error: {
            code: 'registration_number_taken',
            message: 'Matrícula já cadastrada.',
            details: null,
          },
        },
        { status: 409 },
      );
    }
    const { course_id, ...rest } = body;
    const updated = {
      ...list[index]!,
      ...rest,
      ...(course_id
        ? { course: { id: Number(course_id), name: `Curso ${String(course_id)}` } }
        : {}),
    } as AdminUser;
    list[index] = updated;
    return HttpResponse.json(updated);
  }),
  http.patch('*/api/admin/:kind/:userId/status', async ({ params, request }) => {
    const list = users[String(params.kind)];
    if (!list) return undefined;
    const user = list.find((u) => u.user_id === Number(params.userId));
    if (!user) return notFound('Usuário não encontrado.');
    const { active } = (await request.json()) as { active: boolean };
    user.active = active;
    return HttpResponse.json({ user_id: user.user_id, active });
  }),

  http.get('*/api/admin/support/tickets', ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const priority = url.searchParams.get('priority');
    return HttpResponse.json(
      page(
        tickets.filter(
          (t) =>
            matches(`${t.title} ${t.requester.name}`, url.searchParams.get('search')) &&
            (!status || t.status === status) &&
            (!priority || t.priority === priority),
        ),
      ),
    );
  }),
  http.get('*/api/admin/support/tickets/:ticketId', ({ params }) => {
    const ticket = tickets.find((t) => t.id === params.ticketId);
    return ticket ? HttpResponse.json(ticket) : notFound('Chamado não encontrado.');
  }),
  http.patch('*/api/admin/support/tickets/:ticketId', async ({ params, request }) => {
    const index = tickets.findIndex((t) => t.id === params.ticketId);
    if (index < 0) return notFound('Chamado não encontrado.');
    const body = (await request.json()) as Partial<SupportTicketAdmin>;
    const current = tickets[index]!;
    const now = new Date().toISOString();
    // Como o back: a data muda quando o texto da resposta muda; resposta apagada zera (#399).
    const response =
      body.support_response === undefined ? current.support_response : body.support_response;
    const respondedAt =
      response === current.support_response ? current.responded_at : response ? now : null;
    const updated = { ...current, ...body, responded_at: respondedAt, updated_at: now };
    tickets[index] = updated;
    return HttpResponse.json(updated);
  }),
];
