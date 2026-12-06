import { render, screen } from '@testing-library/react';
import type { StageDeliverable } from '../types';
import { StageDetailsDialog } from './StageDetailsDialog';

const item = (description: string): StageDeliverable => ({
  stage: {
    id: 1,
    order: 1,
    name: 'Ideia',
    description,
    kind: 'SUBMISSION',
    starts_at: '2027-03-01T03:00:00Z',
    ends_at: '2027-03-20T02:59:00Z',
    evaluation_ends_at: null,
    scored: true,
    max_score: '3.00',
    phase_status: 'OPEN',
  },
  fields: [],
  status: 'NOT_SUBMITTED',
  team_ends_at: '2027-03-20T02:59:00Z',
  official_version_id: null,
  versions: [],
});

describe('StageDetailsDialog', () => {
  it('mostra a descrição que o admin escreveu na etapa (#399)', () => {
    render(<StageDetailsDialog item={item('Envie o resumo da ideia.')} onOpenChange={() => {}} />);
    expect(screen.getByText('Envie o resumo da ideia.')).toBeInTheDocument();
  });

  it('sem descrição, orienta a consultar o edital', () => {
    render(<StageDetailsDialog item={item('')} onOpenChange={() => {}} />);
    expect(screen.getByText('Consulte o edital para as orientações.')).toBeInTheDocument();
  });
});
