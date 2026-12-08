import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { server } from '@/mocks/server';
import { notify } from '@/shared/ui';
import { ProfilePage } from './ProfilePage';

const profile = {
  name: 'Maria Souza',
  email: 'maria.souza@a.catolica-to.edu.br',
  registration_number: '20261234',
  course: { id: 1, name: 'Engenharia de Software' },
  term: 3,
  about: '',
};

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ProfilePage (Meu perfil)', () => {
  beforeEach(() => {
    server.use(http.get('*/api/me/profile', () => HttpResponse.json(profile)));
  });

  it('mostra os dados do aluno só para leitura', async () => {
    renderPage();

    expect(await screen.findByText('Maria Souza')).toBeInTheDocument();
    expect(screen.getByText('maria.souza@a.catolica-to.edu.br')).toBeInTheDocument();
    expect(screen.getByText('20261234')).toBeInTheDocument();
    // Curso no subtítulo e na lista de dados, os dois com o ícone.
    const courses = screen.getAllByText('Engenharia de Software');
    expect(courses).toHaveLength(2);
    for (const course of courses) {
      expect(course.parentElement?.querySelector('[data-course-icon]')).toBeInTheDocument();
    }
    expect(courses[0]?.closest('p')).toHaveTextContent('Engenharia de Software · 3º período');
    expect(courses[1]?.closest('dd')).toHaveTextContent(/^Engenharia de Software$/);
    expect(screen.getByText('3º')).toBeInTheDocument();
    expect(screen.getAllByRole('textbox')).toHaveLength(1);
  });

  it('limita "Sobre mim" a 500 caracteres e explica quem vê', async () => {
    renderPage();

    const about = await screen.findByLabelText('Sobre mim');
    expect(about).toHaveAttribute('maxlength', '500');
    expect(screen.getByText(/Aparece para a liderança das equipes/)).toBeInTheDocument();
  });

  it('salva só o about aparado e avisa', async () => {
    const onPatch = vi.fn();
    const success = vi.spyOn(notify, 'success');
    server.use(
      http.patch('*/api/me/profile', async ({ request }) => {
        const body = (await request.json()) as { about: string };
        onPatch(body);
        return HttpResponse.json({ ...profile, about: body.about });
      }),
    );
    renderPage();

    await userEvent.type(await screen.findByLabelText('Sobre mim'), '  Gosto de dados.  ');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(onPatch).toHaveBeenCalledWith({ about: 'Gosto de dados.' }));
    await waitFor(() => expect(success).toHaveBeenCalledWith('Perfil atualizado.'));
  });

  it('mantém o texto digitado quando a API recusa', async () => {
    server.use(
      http.patch('*/api/me/profile', () =>
        HttpResponse.json(
          { error: { code: 'server_error', message: 'Falha ao salvar.', details: null } },
          { status: 500 },
        ),
      ),
    );
    renderPage();

    const about = await screen.findByLabelText('Sobre mim');
    await userEvent.type(about, 'Meu texto');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(about).toHaveValue('Meu texto');
  });

  it('avisa quando o perfil não carrega', async () => {
    server.use(http.get('*/api/me/profile', () => HttpResponse.json({}, { status: 500 })));
    renderPage();

    expect(await screen.findByText(/Não foi possível carregar/)).toBeInTheDocument();
  });
});
