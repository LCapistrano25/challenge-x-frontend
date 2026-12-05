import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { StageDeliverable } from '../types';
import { StageDeliveryList } from './StageDeliveryList';

const item: StageDeliverable = {
  stage: {
    id: 1,
    order: 1,
    name: 'Ideia',
    description: '',
    kind: 'SUBMISSION',
    starts_at: '2027-03-01T03:00:00Z',
    ends_at: '2027-03-10T02:59:00Z',
    evaluation_ends_at: null,
    scored: true,
    max_score: '3.00',
    phase_status: 'OPEN',
    videos: [],
  },
  fields: [],
  status: 'NOT_SUBMITTED',
  team_ends_at: '2027-03-20T02:59:00Z',
  official_version_id: null,
  versions: [],
};

const renderAt = (now: string) =>
  render(
    <MemoryRouter>
      <StageDeliveryList items={[item]} now={new Date(now)} />
    </MemoryRouter>,
  );

describe('StageDeliveryList', () => {
  it('marca "Último dia" pelo prazo da equipe', () => {
    renderAt('2027-03-19T12:00:00Z');
    expect(screen.getByText('Último dia')).toBeInTheDocument();
  });

  it('não marca antes do dia do prazo', () => {
    renderAt('2027-03-18T12:00:00Z');
    expect(screen.queryByText('Último dia')).not.toBeInTheDocument();
  });
});
