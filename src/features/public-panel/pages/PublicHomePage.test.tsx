import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { routes } from '@/app/router/routes';
import { AuthProvider, simulateMicrosoftLogin } from '@/features/auth';
import { buildCurrentEdition } from '@/mocks/fixtures/academic-home';
import { server } from '@/mocks/server';

function renderHome() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: ['/'] });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe('home pública', () => {
  it('deixa pular direto para o conteúdo pelo teclado', async () => {
    renderHome();

    const skip = await screen.findByRole('link', { name: 'Pular para o conteúdo' });
    expect(skip).toHaveAttribute('href', '#conteudo');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'conteudo');
  });

  it('usa o destaque da edição como título da página e diz para onde leva a lista', async () => {
    renderHome();

    expect(await screen.findByRole('heading', { level: 1, name: 'Desafio X' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver todos os projetos' })).toHaveAttribute(
      'href',
      '/projetos',
    );
  });

  it('mostra a etapa atual junto do destaque e abre o cronograma no celular', async () => {
    const open = buildCurrentEdition().stages.find((s) => s.phase_status === 'OPEN')!;
    renderHome();

    const current = await screen.findByRole('group', { name: 'Etapa atual' });
    expect(current).toHaveTextContent(open.name);
    const toggle = screen.getByRole('button', { name: 'Ver cronograma completo' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });

  it('mostra no cronograma os vídeos de cada etapa, só com links http e https', async () => {
    const edition = buildCurrentEdition();
    const [first, ...others] = edition.stages;
    const videos = [
      { title: 'Como montar a equipe', url: 'https://youtu.be/abc' },
      { title: 'Link perigoso', url: 'javascript:alert(1)' },
    ];
    server.use(
      http.get('*/api/public/editions/current', () =>
        HttpResponse.json({ ...edition, stages: [{ ...first!, videos }, ...others] }),
      ),
    );
    renderHome();

    const link = await screen.findByRole('link', { name: 'Como montar a equipe' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(
      screen.getByRole('heading', { name: `Orientações: ${first!.name}` }),
    ).toBeInTheDocument();
    // Etapas sem vídeo não ganham bloco.
    expect(screen.getAllByRole('heading', { name: /^Orientações/ })).toHaveLength(1);
    expect(screen.queryByText('Link perigoso')).not.toBeInTheDocument();
  });

  it('destaca três projetos em grade', async () => {
    renderHome();

    const list = await screen.findByRole('list', { name: 'Projetos da edição' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
  });

  it('avisa o visitante de que as dúvidas pedem login', async () => {
    renderHome();

    expect(await screen.findByRole('link', { name: 'Entrar para tirar dúvidas' })).toHaveAttribute(
      'href',
      '/login',
    );
  });

  it('leva o aluno logado direto para as dúvidas', async () => {
    await simulateMicrosoftLogin('academico@exemplo.com');
    renderHome();

    expect(await screen.findByRole('link', { name: 'Perguntas frequentes' })).toHaveAttribute(
      'href',
      '/academico/duvidas',
    );
    expect(
      screen.queryByRole('link', { name: 'Entrar para tirar dúvidas' }),
    ).not.toBeInTheDocument();
  });
});
