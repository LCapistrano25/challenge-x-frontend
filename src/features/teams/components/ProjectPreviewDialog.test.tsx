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
  problem: 'Perda de água na rede.',
  methodology: 'Sensores e coleta semanal.',
  target_audience: 'Moradores do bairro.',
  location: 'Campus Sul',
  advisor_name: 'Profa. Ana',
  reference_url: 'https://exemplo.org/projeto',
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

  it('mostra os campos descritivos preenchidos e o link de referência', async () => {
    const dialog = await open(project);

    expect(dialog.getByText('Problema identificado')).toBeInTheDocument();
    expect(dialog.getByText('Perda de água na rede.')).toBeInTheDocument();
    expect(dialog.getByText('Metodologia e plano de desenvolvimento')).toBeInTheDocument();
    expect(dialog.getByText('Público beneficiado')).toBeInTheDocument();
    expect(dialog.getByText('Local de aplicação')).toBeInTheDocument();
    expect(dialog.getByText('Docente orientadora')).toBeInTheDocument();
    expect(dialog.getByText('Profa. Ana')).toBeInTheDocument();
    expect(dialog.queryByText('E-mail da orientadora')).not.toBeInTheDocument();
    const link = dialog.getByRole('link', { name: 'https://exemplo.org/projeto' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('omite os campos descritivos vazios', async () => {
    const dialog = await open({
      ...project,
      problem: '',
      methodology: '',
      target_audience: '',
      location: '',
      advisor_name: '',
      reference_url: '',
    });

    expect(dialog.queryByText('Problema identificado')).not.toBeInTheDocument();
    expect(dialog.queryByText('Metodologia e plano de desenvolvimento')).not.toBeInTheDocument();
    expect(dialog.queryByText('Docente orientadora')).not.toBeInTheDocument();
    expect(dialog.queryByText('Link de referência')).not.toBeInTheDocument();
    expect(dialog.queryByRole('link')).not.toBeInTheDocument();
  });

  it('link de referência inválido ou javascript: vira texto', async () => {
    const dialog = await open({ ...project, reference_url: 'javascript:alert(1)' });

    expect(dialog.getByText('javascript:alert(1)')).toBeInTheDocument();
    expect(dialog.queryByRole('link')).not.toBeInTheDocument();
  });
});
