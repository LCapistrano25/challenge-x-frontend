import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Invitation, JoinRequest } from '../types';
import { InvitationsCard, TeamStartCard } from './NoTeamHome';

const day = 24 * 60 * 60 * 1000;
const past = new Date(Date.now() - 3 * day).toISOString();
const future = new Date(Date.now() + 3 * day).toISOString();

const invitation = (expires_at: string | null): Invitation => ({
  id: 1,
  team: { id: 9, name: 'Pequi 147', code: 'ABC123' },
  student: { user_id: '2', name: 'Eduarda' },
  status: 'PENDING',
  message: '',
  created_at: past,
  responded_at: null,
  leader: { name: 'Lucas', course: { id: 1, name: 'Agronomia' } },
  expires_at,
});

const sentRequest: JoinRequest = {
  id: 7,
  team: { id: 9, name: 'Pequi 147', code: 'ABC123', project: null },
  student: { user_id: '2', name: 'Eduarda', course: { id: 1, name: 'Agronomia' } },
  status: 'PENDING',
  message: '',
  created_at: past,
  responded_at: null,
};

describe('Home sem equipe depois do prazo', () => {
  it('o pedido enviado tem "Ver projeto"', () => {
    render(
      <InvitationsCard
        invitations={[]}
        sentRequest={sentRequest}
        formationDeadline={future}
        onRespond={() => {}}
      />,
    );
    expect(screen.getByRole('button', { name: 'Ver projeto' })).toBeInTheDocument();
  });

  it('formação encerrada: explica em vez de oferecer criar ou procurar equipe', () => {
    render(<TeamStartCard formationDeadline={past} />, { wrapper: MemoryRouter });
    expect(screen.queryByRole('link', { name: 'Criar minha equipe' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Encontrar equipes' })).not.toBeInTheDocument();
    expect(screen.getByText(/formação de equipes desta edição terminou/)).toBeInTheDocument();
  });

  it('formação aberta: mantém os atalhos', () => {
    render(<TeamStartCard formationDeadline={future} />, { wrapper: MemoryRouter });
    expect(screen.getByRole('link', { name: 'Criar minha equipe' })).toBeInTheDocument();
  });

  it('convite vencido aparece sem Aceitar/Recusar e diz quando expirou', () => {
    render(
      <InvitationsCard
        invitations={[invitation(past)]}
        sentRequest={null}
        formationDeadline={past}
        onRespond={() => {}}
      />,
    );
    expect(screen.queryByRole('button', { name: /Aceitar convite/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Recusar convite/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Expirou em/)).toBeInTheDocument();
  });

  it('convite dentro do prazo continua com as ações', () => {
    render(
      <InvitationsCard
        invitations={[invitation(future)]}
        sentRequest={null}
        formationDeadline={future}
        onRespond={() => {}}
      />,
    );
    expect(screen.getByRole('button', { name: /Aceitar convite/ })).toBeInTheDocument();
  });

  it('mostra o recado do líder no convite (#399)', () => {
    render(
      <InvitationsCard
        invitations={[{ ...invitation(future), message: 'Precisamos de alguém de Direito.' }]}
        sentRequest={null}
        formationDeadline={future}
        onRespond={() => {}}
      />,
    );
    expect(screen.getByText('“Precisamos de alguém de Direito.”')).toBeInTheDocument();
  });
});
