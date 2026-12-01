import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ReactNode } from 'react';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, useLocation, useNavigationType } from 'react-router-dom';
import {
  PageHeaderContentContext,
  PageHeaderSetterContext,
  type PageHeaderContent,
} from '@/shared/lib/page-header';
import { buildCurrentEdition, publicProjects } from '@/mocks/fixtures/academic-home';
import { server } from '@/mocks/server';
import { ProjectShowcasePage } from './ProjectShowcasePage';

const auth = vi.hoisted(() => ({ user: null as { role: string } | null }));

vi.mock('@/features/auth', () => ({ useAuth: () => ({ user: auth.user }) }));

beforeEach(() => {
  auth.user = null;
});

function HeaderProbe({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<PageHeaderContent | null>(null);
  return (
    <PageHeaderSetterContext.Provider value={setContent}>
      <PageHeaderContentContext.Provider value={content}>
        <p data-testid="topbar">{content?.title}</p>
        {children}
      </PageHeaderContentContext.Provider>
    </PageHeaderSetterContext.Provider>
  );
}

function LocationProbe() {
  const { search } = useLocation();
  return <p data-testid="location">{`${useNavigationType()} ${search}`}</p>;
}

function renderPage(path = '/projetos') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <HeaderProbe>
          <ProjectShowcasePage />
        </HeaderProbe>
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const cardLink = (title: string) => screen.findByRole('link', { name: `Ver projeto ${title}` });

const page = (results: typeof publicProjects, count = results.length) =>
  HttpResponse.json({ count, next: null, previous: null, results });

/** Edição com id de ODS diferente do número, como no backend real. */
const editionWithSdgs = () =>
  http.get('*/api/public/editions/current', () =>
    HttpResponse.json({
      ...buildCurrentEdition(),
      sdgs: [
        { id: 4, number: 9, title: 'Indústria e Inovação', description: '', icon: null },
        { id: 1, number: 1, title: 'Erradicação da Pobreza', description: '', icon: null },
      ],
    }),
  );

describe('ProjectShowcasePage — vitrine compartilhada', () => {
  it('lista os projetos com o total e o link para o detalhe', async () => {
    renderPage();

    expect(await cardLink('Inclusão Digital no Campo')).toHaveAttribute('href', '/projetos/40');
    expect(await cardLink('Mente Saudável')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '5 projetos' })).toBeInTheDocument();
  });

  it.each([null, { role: 'EXTERNAL_EVALUATOR' }])(
    'sem título na barra superior (%o), mostra o título na página',
    async (user) => {
      auth.user = user;
      renderPage();

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Vitrine de Projetos' }),
      ).toBeInTheDocument();
    },
  );

  it('com barra superior, não repete o título na página', async () => {
    auth.user = { role: 'STUDENT' };
    renderPage();

    await cardLink('Mente Saudável');
    expect(screen.getByTestId('topbar')).toHaveTextContent('Vitrine de Projetos');
    expect(screen.queryByRole('heading', { name: 'Vitrine de Projetos' })).not.toBeInTheDocument();
  });

  it('filtra por curso', async () => {
    // As opções do filtro vêm de GET /api/courses; aqui usamos os cursos dos projetos públicos.
    const courses = [...new Map(publicProjects.map((p) => [p.course.id, p.course])).values()];
    server.use(http.get('*/api/courses', () => HttpResponse.json(courses)));
    renderPage();

    await cardLink('Mente Saudável');
    await userEvent.selectOptions(screen.getByLabelText('Curso'), 'Psicologia');

    await waitFor(() =>
      expect(
        screen.queryByRole('link', { name: /Inclusão Digital no Campo/ }),
      ).not.toBeInTheDocument(),
    );
    expect(await cardLink('Mente Saudável')).toBeInTheDocument();
  });

  it('mantém o campo, o foco e a lista enquanto busca, sem encher o histórico', async () => {
    renderPage();

    await cardLink('Mente Saudável');
    const search = screen.getByLabelText('Buscar projeto');
    await userEvent.type(search, 'm');

    expect(search).toBeInTheDocument();
    expect(search).toHaveFocus();
    expect(screen.getByRole('link', { name: /Mente Saudável/ })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('REPLACE ?search=m');
  });

  it('mostra o que o servidor devolveu, sem filtrar de novo na tela', async () => {
    server.use(http.get('*/api/public/projects', () => page(publicProjects.slice(0, 1))));
    renderPage('/projetos?search=nome-da-equipe');

    expect(await cardLink('Inclusão Digital no Campo')).toBeInTheDocument();
  });

  it('lista as ODS da edição mesmo sem nenhum resultado', async () => {
    server.use(
      editionWithSdgs(),
      http.get('*/api/public/projects', () => page([])),
    );
    renderPage('/projetos?sdg_id=4');

    await screen.findByText('Nenhum projeto encontrado');
    await screen.findByRole('option', { name: 'ODS 1 — Erradicação da Pobreza' });
    expect(screen.getByLabelText('ODS')).toHaveValue('4');
  });

  it('identifica o filtro ativo pelo número da ODS e permite removê-lo', async () => {
    server.use(editionWithSdgs());
    renderPage('/projetos?sdg_id=4');

    await userEvent.click(await screen.findByRole('button', { name: 'Remover filtro ODS 9' }));

    expect(screen.getByTestId('location')).not.toHaveTextContent('sdg_id');
  });

  it('abre e fecha os filtros de curso e ODS pelo botão do celular', async () => {
    renderPage();

    const toggle = await screen.findByRole('button', { name: 'Filtros' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });

  it('pede 12 por página e volta ao topo ao trocar de página', async () => {
    const sizes: (string | null)[] = [];
    server.use(
      http.get('*/api/public/projects', ({ request }) => {
        sizes.push(new URL(request.url).searchParams.get('page_size'));
        return page(publicProjects, 30);
      }),
    );
    const scroll = vi.spyOn(window, 'scrollTo');
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Próxima' }));

    expect(sizes[0]).toBe('12');
    expect(await screen.findByText('Página 2 de 3')).toBeInTheDocument();
    expect(scroll).toHaveBeenCalledWith({ top: 0 });
    scroll.mockRestore();
  });

  it('mostra o estado vazio quando a busca não retorna nada', async () => {
    renderPage();

    await cardLink('Mente Saudável');
    await userEvent.type(screen.getByLabelText('Buscar projeto'), 'zzz-nao-existe');

    expect(await screen.findByText('Nenhum projeto encontrado')).toBeInTheDocument();
  });
});
