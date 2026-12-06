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
  it('abre na aba Vencedores com o pódio de cada edição e a vigente "em breve"', async () => {
    renderPage();

    // Edição vigente aparece como "em breve".
    expect(await screen.findByText('Em breve')).toBeInTheDocument();

    // Pódio da edição encerrada mais recente.
    const podium = within(
      await screen.findByRole('region', { name: 'Vencedores de Desafio X 2025/2' }),
    );
    expect(podium.getByText('1º · Grande Vencedor')).toBeInTheDocument();
    expect(podium.getByText('EcoRota Universitária')).toBeInTheDocument();

    // Há pódios de mais de uma edição passada.
    expect(
      screen.getByRole('region', { name: 'Vencedores de Desafio X 2024/2' }),
    ).toBeInTheDocument();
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

  it('na aba Projetos passados, o link preserva o contexto (?from=/acervo)', async () => {
    renderPage();

    await userEvent.click(await screen.findByRole('tab', { name: 'Projetos passados' }));

    const section = within(await screen.findByRole('region', { name: 'Projetos passados' }));
    expect(section.getByRole('link', { name: /EcoRota Universitária/ })).toHaveAttribute(
      'href',
      '/projetos/600?from=/acervo',
    );
  });

  it('na aba Vencedores, filtra o pódio pela edição escolhida (#399)', async () => {
    renderPage();

    await screen.findByRole('region', { name: 'Vencedores de Desafio X 2025/2' });
    await userEvent.selectOptions(screen.getByLabelText('Ir para a edição'), 'Desafio X 2024/2');

    expect(
      screen.getByRole('region', { name: 'Vencedores de Desafio X 2024/2' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Vencedores de Desafio X 2025/2' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Em breve')).not.toBeInTheDocument();
  });

  it('troca a edição na aba Projetos passados', async () => {
    renderPage();

    await userEvent.click(await screen.findByRole('tab', { name: 'Projetos passados' }));
    await screen.findByRole('link', { name: /EcoRota Universitária/ });
    await userEvent.selectOptions(screen.getByLabelText('Edição'), 'Desafio X 2024/2');

    expect(await screen.findByRole('link', { name: /Energia na Escola/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /EcoRota Universitária/ })).not.toBeInTheDocument();
  });
});
