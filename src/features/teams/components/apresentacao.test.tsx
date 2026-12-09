import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { JoinRequest, TeamMember, TeamProjectSummary } from '../types';
import { MyTeamMembersCard } from './MyTeamMembersCard';
import { ProjectPreviewDialog } from './ProjectPreviewDialog';
import { TeamPendingCard } from './TeamPendingCard';

const html = '<b>negrito</b> <img src=x onerror=alert(1)>\nlinha 2';

const course = { id: 1, name: 'Engenharia de Software' };
const request = (about?: string): JoinRequest => ({
  id: 1,
  team: { id: 9, name: 'Aurora', code: 'ABC', project: null },
  student: {
    user_id: 's1',
    name: 'Luiza Costa',
    course,
    ...(about === undefined ? {} : { about }),
  },
  status: 'PENDING',
  message: '',
  created_at: '2026-10-01T10:00:00Z',
  responded_at: null,
});

function pending(joinRequests: JoinRequest[]) {
  const queryClient = new QueryClient();
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <TeamPendingCard teamId={9} joinRequests={joinRequests} invitations={[]} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('apresentação do aluno', () => {
  it('no pedido, HTML aparece como texto, sem criar elementos', () => {
    pending([request(html)]);

    const item = screen.getByRole('listitem', { name: 'Luiza Costa' });
    expect(item.querySelector('b, img')).toBeNull();
    expect(item).toHaveTextContent('<b>negrito</b> <img src=x onerror=alert(1)>');
  });

  it.each([undefined, ''])('no pedido, about %j não deixa parágrafo vazio', (about) => {
    pending([request(about)]);

    const item = screen.getByRole('listitem', { name: 'Luiza Costa' });
    expect(item.querySelectorAll('p')).toHaveLength(0);
  });

  it('no cartão de integrantes, HTML aparece como texto', () => {
    const members: TeamMember[] = [
      {
        id: 1,
        student: { user_id: 's1', name: 'Ana Maria', course, about: html },
        role: 'LEADER',
        joined_at: '2026-10-22T16:00:00Z',
      },
    ];
    render(<MyTeamMembersCard members={members} maxMembers={6} selfMemberId={1} manage />);

    const item = screen.getByRole('listitem', { name: 'Ana Maria' });
    expect(item.querySelector('b, img')).toBeNull();
    expect(item).toHaveTextContent('<b>negrito</b>');
  });
});

describe('ProjectPreviewDialog — bordas', () => {
  const project: TeamProjectSummary = {
    title: html,
    summary: '',
    objective: '',
    challenge: {
      id: 1,
      description: 'Desafio.',
      course,
      sdg: { id: 6, number: 6, title: 'Água' },
    },
    category: null,
    problem: '',
    methodology: '',
    target_audience: '',
    location: '',
    advisor_name: '',
    reference_url: '',
  };

  it('HTML nos textos do projeto aparece como texto', async () => {
    render(<ProjectPreviewDialog teamName="Aurora" project={project} />);
    await userEvent.click(screen.getByRole('button', { name: 'Ver projeto' }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog.querySelector('b, img')).toBeNull();
    expect(within(dialog).getByText(/<b>negrito<\/b>/)).toBeInTheDocument();
  });

  it('título só com espaços e sem resumo, objetivo e eixo: mostra só o desafio', async () => {
    render(<ProjectPreviewDialog teamName="Aurora" project={{ ...project, title: '   ' }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Ver projeto' }));

    const dialog = within(await screen.findByRole('dialog'));
    expect(screen.getByRole('dialog', { name: 'Equipe Aurora Projeto' })).toBeVisible();
    for (const label of ['Resumo', 'Objetivo', 'Eixo:']) {
      expect(dialog.queryByText(label)).not.toBeInTheDocument();
    }
    expect(dialog.getByText('Desafio.')).toBeInTheDocument();
    expect(dialog.getByText('ODS 6 · Água')).toBeInTheDocument();
    expect(dialog.queryByText(/ainda não escolheu/)).not.toBeInTheDocument();
  });

  it('o nome da equipe vai no título do diálogo, também com null', async () => {
    render(<ProjectPreviewDialog teamName="Aurora" project={null} />);
    await userEvent.click(screen.getByRole('button', { name: 'Ver projeto' }));

    expect(await screen.findByRole('dialog', { name: 'Equipe Aurora Projeto' })).toBeVisible();
  });
});
