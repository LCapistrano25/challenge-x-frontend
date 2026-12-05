import { render, screen } from '@testing-library/react';
import type { StageVideo } from '@/shared/types/api';
import type { StageDeliverable } from '../types';
import { StageDetailsDialog } from './StageDetailsDialog';

const item = (description: string, videos: StageVideo[] = []): StageDeliverable => ({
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
    videos,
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

  it('lista em "Orientações" os vídeos, abrindo em outra aba, só com links http e https', () => {
    const videos = [
      { title: 'Como montar o pitch', url: 'HTTPS://youtu.be/abc' },
      { title: 'Link perigoso', url: 'javascript:alert(1)' },
    ];
    render(<StageDetailsDialog item={item('', videos)} onOpenChange={() => {}} />);

    expect(screen.getByRole('heading', { name: 'Orientações' })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Como montar o pitch' });
    expect(link).toHaveAttribute('href', 'HTTPS://youtu.be/abc');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.queryByText('Link perigoso')).not.toBeInTheDocument();
  });

  it('sem vídeos, não mostra a seção', () => {
    render(<StageDetailsDialog item={item('')} onOpenChange={() => {}} />);
    expect(screen.queryByRole('heading', { name: 'Orientações' })).not.toBeInTheDocument();
  });
});
