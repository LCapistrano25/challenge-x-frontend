import { http as mswHttp, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import {
  PageHeaderContentContext,
  PageHeaderSetterContext,
  type PageHeaderContent,
} from '@/shared/lib/page-header';
import { HistoricArchivePage } from './HistoricArchivePage';

function HeaderProbe({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<PageHeaderContent | null>(null);
  return (
    <PageHeaderSetterContext.Provider value={setContent}>
      <PageHeaderContentContext.Provider value={content}>
        {children}
      </PageHeaderContentContext.Provider>
    </PageHeaderSetterContext.Provider>
  );
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <HeaderProbe>
          <HistoricArchivePage />
        </HeaderProbe>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('HistoricArchivePage — acervo e galeria de vencedores (RF46)', () => {
  it('começa direto no seletor de edições sem repetir o título interno', async () => {
    renderPage();

    expect(
      await screen.findByRole('navigation', { name: 'Edições do acervo' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Acervo Histórico')).not.toBeInTheDocument();
  });

  it('abre no pódio da edição encerrada mais recente, destacando o 1º lugar', async () => {
    renderPage();

    const podium = within(
      await screen.findByRole('region', { name: 'Vencedores de Desafio X 2025/2' }),
    );
    expect(await podium.findByText('EcoRota Universitária')).toBeInTheDocument();
    // Um "Grande Vencedor" (1º lugar) por categoria.
    expect(podium.getAllByText('Grande Vencedor').length).toBeGreaterThan(0);
  });

  it('mostra 3 colocados por categoria', async () => {
    renderPage();

    const edition = await screen.findByRole('region', { name: 'Vencedores de Desafio X 2025/2' });
    const proto = await within(edition).findByRole('list', { name: 'Protótipos e Artefatos' });
    expect(within(proto).getAllByRole('heading', { level: 3 })).toHaveLength(3);
    expect(within(edition).getByRole('list', { name: 'Impacto Social' })).toBeInTheDocument();
  });

  it('a edição vigente aparece na barra e, ao selecioná-la, mostra "em breve"', async () => {
    renderPage();

    await screen.findByRole('region', { name: 'Vencedores de Desafio X 2025/2' });
    expect(screen.queryByText('Em breve')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Desafio X 2026\/1/ }));

    expect(await screen.findByText('Em breve')).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Vencedores de Desafio X 2025/2' }),
    ).not.toBeInTheDocument();
  });

  it('separa o pódio por categoria', async () => {
    const winner = (award: number, id: number, category: string) => ({
      award,
      course: { id: 1, name: 'Direito' },
      category: { id: category === 'Software' ? 1 : 2, name: category },
      project: {
        id,
        title: `Projeto ${id}`,
        summary: '',
        sdg: { id: 3, number: 3, title: 'Saúde e Bem-estar' },
        course: { id: 1, name: 'Direito' },
        category: null,
        members: [],
      },
    });
    server.use(
      mswHttp.get('*/api/public/editions/:editionId/winners', () =>
        HttpResponse.json([
          winner(2, 2, 'Software'),
          winner(1, 3, 'Processos'),
          winner(1, 1, 'Software'),
        ]),
      ),
    );
    renderPage();

    const edition = await screen.findByRole('region', { name: 'Vencedores de Desafio X 2025/2' });
    const software = await within(edition).findByRole('list', { name: 'Software' });
    expect(
      within(software)
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(['Projeto 1', 'Projeto 2']);
    expect(within(edition).getByRole('list', { name: 'Processos' })).toBeInTheDocument();
  });

  it('nos projetos da edição, o link preserva o contexto (?from=/acervo)', async () => {
    renderPage();

    const section = within(await screen.findByRole('region', { name: 'Projetos passados' }));
    expect(await section.findByRole('link', { name: /EcoRota Universitária/ })).toHaveAttribute(
      'href',
      '/projetos/600?from=/acervo',
    );
  });

  it('troca a edição ativa pela barra de edições (#399)', async () => {
    renderPage();

    await screen.findByRole('region', { name: 'Vencedores de Desafio X 2025/2' });
    await userEvent.click(screen.getByRole('button', { name: /Desafio X 2024\/2/ }));

    expect(
      await screen.findByRole('region', { name: 'Vencedores de Desafio X 2024/2' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Vencedores de Desafio X 2025/2' }),
    ).not.toBeInTheDocument();
  });

  it('limpa os filtros ao trocar de edição', async () => {
    renderPage();

    const region = await screen.findByRole('region', { name: 'Projetos passados' });
    await within(region).findByRole('link', { name: /EcoRota Universitária/ });

    const search = screen.getByRole('searchbox', { name: 'Buscar projeto' });
    await userEvent.type(search, 'EcoRota');
    expect(search).toHaveValue('EcoRota');

    await userEvent.click(screen.getByRole('button', { name: /Desafio X 2024\/2/ }));

    await screen.findByRole('region', { name: 'Vencedores de Desafio X 2024/2' });
    expect(screen.getByRole('searchbox', { name: 'Buscar projeto' })).toHaveValue('');
  });

  it('os projetos acompanham a edição escolhida na barra', async () => {
    renderPage();

    const region = await screen.findByRole('region', { name: 'Projetos passados' });
    expect(
      await within(region).findByRole('link', { name: /EcoRota Universitária/ }),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Desafio X 2024\/2/ }));

    const projects = () => within(screen.getByRole('region', { name: 'Projetos passados' }));
    expect(await projects().findByRole('link', { name: /Energia na Escola/ })).toBeInTheDocument();
    expect(
      projects().queryByRole('link', { name: /EcoRota Universitária/ }),
    ).not.toBeInTheDocument();
  });
});
