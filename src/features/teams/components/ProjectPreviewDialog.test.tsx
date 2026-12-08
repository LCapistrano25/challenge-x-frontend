import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { TeamProjectSummary } from '../types';
import { ProjectPreviewDialog } from './ProjectPreviewDialog';

const project: TeamProjectSummary = {
  title: 'Monitoramento de água',
  summary: 'Sensores e painel.',
  objective: 'Reduzir o desperdício.',
  challenge: {
    id: 15,
    description: 'Reduzir o desperdício de água.',
    course: { id: 1, name: 'Engenharia de Software' },
    sdg: { id: 6, number: 6, title: 'Água potável e saneamento' },
  },
  category: { id: 2, name: 'Protótipos e Artefatos' },
};

async function open(value: TeamProjectSummary | null) {
  render(<ProjectPreviewDialog teamName="Equipe Aurora" project={value} />);
  await userEvent.click(screen.getByRole('button', { name: 'Ver projeto' }));
  return within(await screen.findByRole('dialog'));
}

describe('ProjectPreviewDialog', () => {
  it('mostra título, resumo, objetivo, desafio, ODS e eixo', async () => {
    const dialog = await open(project);

    expect(dialog.getByText('Monitoramento de água')).toBeInTheDocument();
    expect(dialog.getByText('Sensores e painel.')).toBeInTheDocument();
    expect(dialog.getByText('Reduzir o desperdício.')).toBeInTheDocument();
    expect(dialog.getByText('Reduzir o desperdício de água.')).toBeInTheDocument();
    expect(dialog.getByText('ODS 6 · Água potável e saneamento')).toBeInTheDocument();
    expect(dialog.getByText('Protótipos e Artefatos')).toBeInTheDocument();
  });

  it('mostra o curso do desafio com o ícone, e só ele', async () => {
    const dialog = await open(project);

    const value = dialog.getByText('Curso do desafio').nextElementSibling;
    expect(value).toHaveTextContent(/^Engenharia de Software$/);
    expect(value?.querySelector('[data-course-icon]')).toBeInTheDocument();
    expect(screen.getByRole('dialog').querySelectorAll('[data-course-icon]')).toHaveLength(1);
  });

  it('omite o que está vazio', async () => {
    const dialog = await open({
      ...project,
      title: '',
      summary: '',
      objective: '',
      category: null,
    });

    expect(dialog.queryByText('Título')).not.toBeInTheDocument();
    expect(dialog.queryByText('Resumo')).not.toBeInTheDocument();
    expect(dialog.queryByText('Objetivo')).not.toBeInTheDocument();
    expect(dialog.queryByText('Eixo')).not.toBeInTheDocument();
    expect(dialog.getByText('Desafio')).toBeInTheDocument();
  });

  it('sem projeto, diz que a equipe ainda não escolheu um desafio', async () => {
    const dialog = await open(null);

    expect(dialog.getByText('A equipe ainda não escolheu um desafio.')).toBeInTheDocument();
  });
});
