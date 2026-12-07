import type { Notification } from '@/features/notifications';

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60 * 1000).toISOString();

/** Avisos de cada perfil que não é o de aluno, com os links no formato da API. */
export const roleNotifications: Record<string, Notification[]> = {
  TEACHER: [
    {
      id: 'd1d2e3f4-a5b6-4c7d-8e9f-0a1b2c3d4e01',
      type: 'EVALUATION',
      title: 'Entrega pronta para avaliar',
      message: 'O prazo de entrega de uma etapa terminou. Avalie os projetos da sua lista.',
      link: '/teacher/projects',
      read_at: null,
      created_at: minutesAgo(20),
    },
    {
      id: 'd1d2e3f4-a5b6-4c7d-8e9f-0a1b2c3d4e02',
      type: 'TEAM',
      title: 'Pedido de liderança aguardando você',
      message: 'Há pedidos de liderança pendentes na equipe Conexão Verde.',
      link: '/equipes/100',
      read_at: null,
      created_at: minutesAgo(180),
    },
  ],
  EXTERNAL_EVALUATOR: [
    {
      id: 'd1d2e3f4-a5b6-4c7d-8e9f-0a1b2c3d4e11',
      type: 'EVALUATION',
      title: 'Formulário final publicado',
      message: 'Os finalistas já podem ser avaliados.',
      link: '/evaluator/finalists',
      read_at: null,
      created_at: minutesAgo(45),
    },
  ],
  ADMIN: [
    {
      id: 'd1d2e3f4-a5b6-4c7d-8e9f-0a1b2c3d4e21',
      type: 'SYSTEM',
      title: 'Projeto sem avaliador',
      message: 'Há projetos sem avaliador nesta edição.',
      link: '/admin/editions/3/evaluator-assignments',
      read_at: null,
      created_at: minutesAgo(30),
    },
    {
      id: 'd1d2e3f4-a5b6-4c7d-8e9f-0a1b2c3d4e22',
      type: 'SYSTEM',
      title: 'Novo chamado de suporte',
      message: 'Um aluno abriu um chamado.',
      link: '/support/tickets/8',
      read_at: null,
      created_at: minutesAgo(240),
    },
    {
      id: 'd1d2e3f4-a5b6-4c7d-8e9f-0a1b2c3d4e23',
      type: 'SYSTEM',
      title: 'Curso sem coordenador',
      message: 'Escolha um coordenador para o curso.',
      link: '/admin/editions/3',
      read_at: '2026-12-01T10:00:00Z',
      created_at: '2026-12-01T09:00:00Z',
    },
  ],
};
