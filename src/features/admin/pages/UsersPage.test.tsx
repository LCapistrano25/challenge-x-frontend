import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { adminOpsHandlers } from '@/mocks/admin-ops';
import { server } from '@/mocks/server';
import { renderPage } from '@/test/render-page';
import { UsersPage } from './UsersPage';

describe('UsersPage', () => {
  // Professores e avaliadores têm mocks próprios das outras telas; aqui valem os desta.
  beforeEach(() => server.use(...adminOpsHandlers));

  it('lista alunos, filtra por status e troca para a aba de professores', async () => {
    const user = userEvent.setup();
    renderPage(<UsersPage />, '/admin/usuarios');

    expect(await screen.findByRole('heading', { level: 1, name: 'Usuários' })).toBeInTheDocument();
    expect(await screen.findByText('Maria Souza')).toBeInTheDocument();
    expect(screen.getByText('João Lima')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Status'), 'false');
    await waitFor(() => expect(screen.queryByText('Maria Souza')).not.toBeInTheDocument());
    expect(screen.getByText('João Lima')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Professores' }));
    expect(await screen.findByText('Carla Mendes')).toBeInTheDocument();
    expect(screen.queryByLabelText('Curso')).not.toBeInTheDocument();
  });

  it('abre a aba pela URL, edita o avaliador e desativa com confirmação', async () => {
    const user = userEvent.setup();
    renderPage(<UsersPage />, '/admin/usuarios?aba=avaliadores');

    await user.click(await screen.findByRole('button', { name: 'Ver detalhes de Ana Ribeiro' }));
    let dialog = within(await screen.findByRole('dialog', { name: 'Ana Ribeiro' }));
    expect(await dialog.findByText('avaliador@instituicao.com')).toBeInTheDocument();

    await user.click(dialog.getByRole('button', { name: 'Editar' }));
    const institution = dialog.getByLabelText('Instituição');
    await user.clear(institution);
    await user.type(institution, 'UniCatólica');
    await user.click(dialog.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('UniCatólica', { selector: 'dd' })).toBeInTheDocument();

    dialog = within(screen.getByRole('dialog', { name: 'Ana Ribeiro' }));
    await user.click(dialog.getByRole('button', { name: 'Desativar' }));
    const confirm = within(await screen.findByRole('dialog', { name: 'Desativar Ana Ribeiro?' }));
    await user.click(confirm.getByRole('button', { name: 'Desativar' }));

    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Desativar Ana Ribeiro?' }),
      ).not.toBeInTheDocument(),
    );
    expect(await screen.findByRole('button', { name: 'Ativar' })).toBeInTheDocument();
  });

  it('mostra no campo a matrícula já cadastrada', async () => {
    const user = userEvent.setup();
    renderPage(<UsersPage />, '/admin/usuarios');

    await user.click(await screen.findByRole('button', { name: 'Ver detalhes de Maria Souza' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Maria Souza' }));
    await user.click(await dialog.findByRole('button', { name: 'Editar' }));
    const registration = dialog.getByLabelText('Matrícula *');
    await user.clear(registration);
    await user.type(registration, '202600124');
    await user.click(dialog.getByRole('button', { name: 'Salvar' }));

    expect(await dialog.findByText('Matrícula já cadastrada.')).toBeInTheDocument();
  });
});
