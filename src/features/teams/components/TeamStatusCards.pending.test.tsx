import { render, screen } from '@testing-library/react';
import { TeamStatusCards } from './TeamStatusCards';

it.each([
  [1, 'ação pendente'],
  [3, 'ações pendentes'],
])('chama %i pendência(s) de ação, não de solicitação', (pending, label) => {
  render(
    <TeamStatusCards
      membersCount={3}
      maxMembers={5}
      pendingActions={pending}
      formationDeadline={null}
    />,
  );

  expect(screen.getByText(label)).toBeInTheDocument();
});
