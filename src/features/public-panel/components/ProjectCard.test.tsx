import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { publicProjects } from '@/mocks/fixtures/academic-home';
import { ProjectCard } from './ProjectCard';

const project = publicProjects[1]!;

function renderCard(members = project.members) {
  render(
    <MemoryRouter>
      <ProjectCard project={{ ...project, members }} />
    </MemoryRouter>,
  );
}

describe('ProjectCard', () => {
  it('mostra a ODS por extenso, o curso e quantos são os integrantes', () => {
    renderCard();

    expect(screen.getByText('ODS 3 · Saúde e Bem-estar')).toBeInTheDocument();
    expect(screen.getByText(project.course.name)).toBeInTheDocument();
    expect(screen.getByText('4 integrantes')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver projeto Mente Saudável' })).toHaveAttribute(
      'href',
      '/projetos/41',
    );
  });

  it('usa o singular com um integrante', () => {
    renderCard(project.members.slice(0, 1));

    expect(screen.getByText('1 integrante')).toBeInTheDocument();
  });
});
