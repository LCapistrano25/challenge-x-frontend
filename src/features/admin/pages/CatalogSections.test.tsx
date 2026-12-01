import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http as mswHttp, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { server } from '@/mocks/server';
import { http } from '@/shared/lib/http';
import { CoursesSection } from '../components/CoursesSection';
import { SdgCatalogSection } from '../components/SdgCatalogSection';

function renderSection(section: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(<QueryClientProvider client={queryClient}>{section}</QueryClientProvider>);
  return userEvent.setup({ delay: null });
}

const rowOf = (name: string) => within(screen.getByText(name).closest('tr')!);
const dialog = () => within(screen.getByRole('dialog'));

beforeEach(() =>
  http.post('/api/auth/sessions/password', { email: 'admin@exemplo.com', password: '123456' }),
);

describe('CoursesSection (admin)', () => {
  it('cadastra, desativa e exclui um curso', async () => {
    const user = renderSection(<CoursesSection />);
    await screen.findByText('Engenharia de Software');

    await user.click(screen.getByRole('button', { name: 'Novo curso' }));
    await user.type(dialog().getByLabelText('Nome *'), 'Direito');
    await user.selectOptions(dialog().getByLabelText('Períodos'), '10');
    await user.click(dialog().getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Direito')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Desativar Direito' }));
    await waitFor(() => expect(rowOf('Direito').getByText('Inativo')).toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'Excluir Direito' }));
    await user.click(dialog().getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(screen.queryByText('Direito')).not.toBeInTheDocument());
  });

  it('convida a cadastrar o primeiro curso', async () => {
    server.use(mswHttp.get('*/api/admin/courses', () => HttpResponse.json([])));
    renderSection(<CoursesSection />);

    expect(await screen.findByText('Cadastre o primeiro curso')).toBeInTheDocument();
  });

  it('mostra o erro de nome repetido no campo', async () => {
    const user = renderSection(<CoursesSection />);
    await screen.findByText('Engenharia de Software');

    await user.click(screen.getByRole('button', { name: 'Novo curso' }));
    await user.type(dialog().getByLabelText('Nome *'), 'Administração');
    await user.click(dialog().getByRole('button', { name: 'Salvar' }));

    expect(await dialog().findByText('Já existe curso com este nome.')).toBeInTheDocument();
  });
});

describe('SdgCatalogSection (admin)', () => {
  it('envia a descrição em branco como texto: o back-end recusa nulo', async () => {
    let body: unknown;
    server.use(
      mswHttp.post('*/api/admin/sdgs', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ id: 99 }, { status: 201 });
      }),
    );
    const user = renderSection(<SdgCatalogSection />);

    await user.click(await screen.findByRole('button', { name: 'Nova ODS' }));
    await user.type(dialog().getByLabelText('Número *'), '5');
    await user.type(dialog().getByLabelText('Título *'), 'Igualdade de Gênero');
    await user.click(dialog().getByRole('button', { name: 'Salvar' }));

    await waitFor(() =>
      expect(body).toEqual({ number: 5, title: 'Igualdade de Gênero', description: '' }),
    );
  });

  it('cadastra uma ODS, edita o título e recusa número repetido', async () => {
    const user = renderSection(<SdgCatalogSection />);
    await screen.findByText('Fome Zero');

    await user.click(screen.getByRole('button', { name: 'Nova ODS' }));
    await user.type(dialog().getByLabelText('Número *'), '2');
    await user.type(dialog().getByLabelText('Título *'), 'Repetida');
    await user.click(dialog().getByRole('button', { name: 'Salvar' }));
    expect(await dialog().findByText('ODS 2 já cadastrada.')).toBeInTheDocument();

    await user.clear(dialog().getByLabelText('Número *'));
    await user.type(dialog().getByLabelText('Número *'), '4');
    await user.click(dialog().getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(await screen.findByRole('button', { name: 'Editar ODS 4' }));
    expect(dialog().getByLabelText('Número *')).toBeDisabled();
    await user.clear(dialog().getByLabelText('Título *'));
    await user.type(dialog().getByLabelText('Título *'), 'Educação de Qualidade');
    await user.click(dialog().getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Educação de Qualidade')).toBeInTheDocument();
  });

  it('avisa quando a ODS em uso não pode ser excluída', async () => {
    const user = renderSection(<SdgCatalogSection />);
    await screen.findByText('Fome Zero');

    await user.click(screen.getByRole('button', { name: 'Excluir ODS 2' }));
    await user.click(dialog().getByRole('button', { name: 'Excluir' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'A ODS está em uso e não pode ser removida.',
    );
  });
});
