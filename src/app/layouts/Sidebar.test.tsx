import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { NAV_ITEMS } from '@/app/config/navigation';
import { Sidebar } from './Sidebar';

function renderAdmin() {
  window.localStorage.setItem('cx.sidebar.expanded', 'true');
  render(
    <MemoryRouter>
      <Sidebar
        area="Administração"
        nav={NAV_ITEMS.ADMIN}
        footer={{
          label: 'Sair',
          avatarName: 'Maria Souza',
          roleLabel: 'Administradora',
          onLogout: () => {},
        }}
      />
    </MemoryRouter>,
  );
}

afterEach(() => window.localStorage.clear());

describe('Sidebar', () => {
  it('agrupa o menu da administração por assunto', () => {
    renderAdmin();

    const entries = screen.getByRole('navigation').querySelectorAll('p, a');
    expect(Array.from(entries, (entry) => entry.textContent)).toEqual([
      'Visão geral',
      'Início',
      'Equipes e projetos',
      'Chamados',
      'Edição',
      'Preparar edição',
      'Edições',
      'Etapas',
      'ODS e desafios',
      'Critérios',
      'Pessoas',
      'Usuários',
      'Professores',
      'Cursos e domínios',
      'Avaliadores dos projetos',
      'Avaliadores externos',
      'Resultados',
      'Avaliação final',
      'Resultado',
    ]);
  });

  it('sai da conta por um botão de ícone, com o nome inteiro ao lado', () => {
    renderAdmin();

    const logout = screen.getByRole('button', { name: 'Sair da conta de Maria Souza' });
    expect(logout).toHaveAttribute('title', 'Sair');
    expect(logout).toHaveTextContent('');
    expect(screen.getByText('Maria Souza')).toBeInTheDocument();
  });
});
