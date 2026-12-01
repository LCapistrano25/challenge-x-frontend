import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http } from '@/shared/lib/http';
import { TeachersPage } from './TeachersPage';

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <TeachersPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup({ delay: null });
}

const rowOf = (name: string) => within(screen.getByText(name).closest('tr')!);

describe('Professores (administração)', () => {
  beforeEach(async () => {
    await http.post('/api/auth/sessions/password', {
      email: 'admin@exemplo.com',
      password: '123456',
    });
  });

  it('lista os professores e filtra pelos inativos', async () => {
    const user = renderPage();
    expect(await screen.findByText('Carla Mendes')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Filtrar por status'), 'false');
    await waitFor(() => expect(screen.queryByText('Carla Mendes')).not.toBeInTheDocument());
    expect(screen.getByText('Marcos Lima')).toBeInTheDocument();
  });

  it('troca o curso vinculado, enviando só os vínculos alterados', async () => {
    const user = renderPage();
    const edit = await screen.findByRole('button', { name: 'Editar vínculos de Carla Mendes' });
    await waitFor(() => expect(edit).toBeEnabled());
    await user.click(edit);

    const dialog = within(screen.getByRole('dialog', { name: 'Editar professor e cursos' }));
    await user.click(dialog.getByRole('checkbox', { name: 'Engenharia de Software' }));
    await user.click(dialog.getByRole('checkbox', { name: 'Design Digital' }));
    await user.click(dialog.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() =>
      expect(rowOf('Carla Mendes').getByText('Design Digital')).toBeInTheDocument(),
    );
    expect(rowOf('Carla Mendes').queryByText(/Engenharia de Software/)).not.toBeInTheDocument();
  });

  it('desativa o professor após confirmação', async () => {
    const user = renderPage();
    const edit = await screen.findByRole('button', { name: 'Editar vínculos de Helena Costa' });
    await waitFor(() => expect(edit).toBeEnabled());
    await user.click(edit);
    await user.click(screen.getByRole('button', { name: 'Desativar' }));
    const confirm = within(screen.getByRole('dialog', { name: 'Desativar Helena Costa?' }));
    await user.click(confirm.getByRole('button', { name: 'Desativar' }));

    await waitFor(() => expect(rowOf('Helena Costa').getByText('Inativo')).toBeInTheDocument());
  });
});
