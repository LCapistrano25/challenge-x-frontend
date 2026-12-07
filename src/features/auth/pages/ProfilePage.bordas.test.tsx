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

const apiError = (status: number, code: string, message: string) =>
  HttpResponse.json({ error: { code, message, details: null } }, { status });

describe('ProfilePage — bordas', () => {
  beforeEach(() => {
    server.use(http.get('*/api/me/profile', () => HttpResponse.json(profile)));
  });

  it('só espaços e quebras de linha vão como "" (a API grava vazio)', async () => {
    const onPatch = vi.fn();
    server.use(
      http.patch('*/api/me/profile', async ({ request }) => {
        const body = (await request.json()) as { about: string };
        onPatch(body);
        return HttpResponse.json({ ...profile, about: '' });
      }),
    );
    renderPage();

    const about = await screen.findByLabelText('Sobre mim');
    await userEvent.type(about, '   {Enter}  {Enter} ');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(onPatch).toHaveBeenCalledWith({ about: '' }));
    expect(about).toHaveValue('');
  });

  it('texto com HTML é mostrado como texto e vai inteiro para a API', async () => {
    const html = '<b>negrito</b> <img src=x onerror=alert(1)>';
    const onPatch = vi.fn();
    server.use(
      http.get('*/api/me/profile', () => HttpResponse.json({ ...profile, about: html })),
      http.patch('*/api/me/profile', async ({ request }) => {
        onPatch(await request.json());
        return HttpResponse.json({ ...profile, about: html });
      }),
    );
    renderPage();

    expect(await screen.findByLabelText('Sobre mim')).toHaveValue(html);
    expect(document.body.querySelector('b, img')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(onPatch).toHaveBeenCalledWith({ about: html }));
  });

  it('mostra o texto salvo que a API devolveu (aparado) no campo', async () => {
    server.use(
      http.patch('*/api/me/profile', () =>
        HttpResponse.json({ ...profile, about: 'Gosto de dados.' }),
      ),
    );
    renderPage();

    const about = await screen.findByLabelText('Sobre mim');
    await userEvent.type(about, ' Gosto de dados. ');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(about).toHaveValue('Gosto de dados.'));
  });

  it.each([
    [400, 'validation_error', 'Texto longo demais.'],
    [403, 'permission_denied', 'Você não pode alterar este perfil.'],
    [500, 'server_error', 'Falha ao salvar.'],
  ])('erro %i mostra a mensagem, mantém o texto e não avisa sucesso', async (status, code, msg) => {
    const success = vi.spyOn(notify, 'success');
    server.use(http.patch('*/api/me/profile', () => apiError(status, code, msg)));
    renderPage();

    const about = await screen.findByLabelText('Sobre mim');
    await userEvent.type(about, 'Meu texto\ncom linhas');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(msg);
    expect(about).toHaveValue('Meu texto\ncom linhas');
    expect(success).not.toHaveBeenCalled();
  });

  it('depois de um erro, salvar de novo limpa o aviso', async () => {
    let calls = 0;
    server.use(
      http.patch('*/api/me/profile', () =>
        ++calls === 1
          ? apiError(500, 'server_error', 'Falha ao salvar.')
          : HttpResponse.json({ ...profile, about: 'ok' }),
      ),
    );
    renderPage();

    await userEvent.type(await screen.findByLabelText('Sobre mim'), 'ok');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });
});
