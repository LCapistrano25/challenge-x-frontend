import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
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

  it('apresenta a competição com o título do hero e leva aos projetos', async () => {
    renderHome();

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Ideias que viram soluções para o mundo real.',
      }),
    ).toBeInTheDocument();
    for (const link of screen.getAllByRole('link', { name: /Explorar projetos/ })) {
      expect(link).toHaveAttribute('href', '/projetos');
    }
    expect(screen.getByRole('link', { name: /Ver todos os projetos/ })).toHaveAttribute(
      'href',
      '/projetos',
    );
  });

  it('tem navegação institucional sem menus de usuário, com Entrar no login existente', async () => {
    renderHome();

    const nav = await screen.findByRole('navigation', { name: 'Navegação principal' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual([
      'Início',
      'Sobre o Desafio X',
      'Como funciona',
      'Projetos',
      'Acervo',
      'Regulamento',
    ]);
    for (const login of screen.getAllByRole('link', { name: 'Entrar' })) {
      expect(login).toHaveAttribute('href', '/login');
    }
    // Visitante não vê a barra lateral nem menus de usuário.
    expect(screen.queryByRole('navigation', { name: /lateral/i })).not.toBeInTheDocument();
  });

  it('mostra a etapa atual e o cronograma vindos da edição', async () => {
    const edition = buildCurrentEdition();
    const open = edition.stages.find((s) => s.phase_status === 'OPEN')!;
    renderHome();

    const current = await screen.findByRole('group', { name: 'Etapa atual' });
    expect(current).toHaveTextContent(open.name);
    const stages = screen.getByRole('list', { name: 'Etapas da edição' });
    expect(within(stages).getAllByRole('listitem')).toHaveLength(edition.stages.length);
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

  it('destaca três projetos com link para o detalhe público', async () => {
    renderHome();

    const list = await screen.findByRole('list', { name: 'Projetos da edição' });
    // Carrossel: até 8 projetos e, no fim, o atalho para a vitrine.
    const cards = within(list).getAllByRole('article');
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.length).toBeLessThanOrEqual(8);
    expect(list.children).toHaveLength(cards.length + 1);
    expect(within(list).getByRole('link', { name: /Ver mais projetos/ })).toHaveAttribute(
      'href',
      '/projetos',
    );
    expect(within(list).getAllByRole('link')[0]).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/projetos\/\d+$/),
    );
  });

  it('oferece o edital em PDF sem exigir login', async () => {
    renderHome();

    expect(await screen.findByRole('link', { name: /Baixar edital/ })).toHaveAttribute(
      'href',
      buildCurrentEdition().regulation_url,
    );
  });

  // Os links dos termos em /cadastro e /aceite abrem nova aba; a marca dali leva para "/".
  it.each([
    ['cadastro pendente', 'novo.aluno@exemplo.com'],
    ['aceite pendente', 'aceite.pendente@exemplo.com'],
  ])('logado com %s: vê a home do visitante, não a do perfil', async (_caso, email) => {
    await simulateMicrosoftLogin(email);
    renderHome();

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Ideias que viram soluções para o mundo real.',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Perguntas frequentes' })).not.toBeInTheDocument();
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
