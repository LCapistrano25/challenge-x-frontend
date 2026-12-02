import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http as mswHttp, HttpResponse } from 'msw';
import { useState, type ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { server } from '@/mocks/server';
import { http } from '@/shared/lib/http';
import {
  PageHeaderContentContext,
  PageHeaderSetterContext,
  type PageHeaderContent,
} from '@/shared/lib/page-header';
import { resetAdminEditionSelection } from '../hooks/useAdminEdition';
import { EditionDetailPage } from './EditionDetailPage';
import { EditionsPage } from './EditionsPage';
import { OdsChallengesPage } from './OdsChallengesPage';

function HeaderProbe({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<PageHeaderContent | null>(null);
  return (
    <PageHeaderSetterContext.Provider value={setContent}>
      <PageHeaderContentContext.Provider value={content}>
        {content && (
          <header>
            <h1>{content.title}</h1>
            {content.actions}
          </header>
        )}
        {children}
      </PageHeaderContentContext.Provider>
    </PageHeaderSetterContext.Provider>
  );
}

function renderAt(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <HeaderProbe>
          <Routes>
            <Route path="/admin/edicoes" element={<EditionsPage />} />
            <Route path="/admin/edicoes/:editionId" element={<EditionDetailPage />} />
            <Route path="/admin/ods-desafios" element={<OdsChallengesPage />} />
          </Routes>
        </HeaderProbe>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup({ delay: null });
}

describe('Administração de edições', () => {
  beforeEach(async () => {
    resetAdminEditionSelection();
    await http.post('/api/auth/sessions/password', {
      email: 'admin@exemplo.com',
      password: '123456',
    });
  });

  it('cadastra edição, trata ano/semestre duplicado e abre a página da edição', async () => {
    const user = renderAt('/admin/edicoes');
    await screen.findByRole('link', { name: 'Desafio X 2027/1' });

    await user.clear(screen.getByLabelText('Ano *'));
    await user.type(screen.getByLabelText('Ano *'), '2027');
    await user.click(screen.getByRole('button', { name: 'Cadastrar edição' }));
    expect(
      await screen.findByText('Já existe edição para este ano e semestre.'),
    ).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Ano *'));
    await user.type(screen.getByLabelText('Ano *'), '2028');
    await user.type(screen.getByLabelText('Nome'), 'Desafio X 2028/1');
    await user.click(screen.getByRole('button', { name: 'Cadastrar edição' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Desafio X 2028/1' }),
    ).toBeInTheDocument();
  });

  it('bloqueia a publicação enquanto outra edição está publicada', async () => {
    renderAt('/admin/edicoes/7');
    expect(await screen.findByText(/Encerre a edição publicada/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publicar edital' })).toBeDisabled();
  });

  it('lista todas as pendências que impedem publicar, não só a primeira', async () => {
    const pending = {
      published_edition: 'Encerre a edição publicada antes de publicar outra.',
      challenges: 'Cadastre um desafio ativo para curso e ODS ativos.',
      stages: 'As etapas pontuadas devem somar 10,00 pontos.',
    };
    server.use(
      mswHttp.get('*/api/admin/editions/:id/publication-readiness', () =>
        HttpResponse.json({ ready: false, pending }),
      ),
    );
    renderAt('/admin/edicoes/7');
    const alert = (await screen.findByText('Não é possível publicar agora.')).closest('[role]')!;
    const items = within(alert as HTMLElement).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual(Object.values(pending));
    expect(screen.getByRole('button', { name: 'Publicar edital' })).toBeDisabled();
  });

  it('exclui a edição em configuração após confirmação e volta para a lista', async () => {
    const user = renderAt('/admin/edicoes/7');
    await user.click(await screen.findByRole('button', { name: 'Excluir edição' }));
    const dialog = screen.getByRole('dialog', { name: 'Excluir a edição?' });
    const confirm = within(dialog).getByRole('button', { name: 'Excluir edição' });
    expect(confirm).toBeDisabled();
    const field = within(dialog).getByLabelText(/^Digite EXCLUIR/);
    await user.type(field, field.closest('div')!.textContent!.match(/EXCLUIR \d{4}/)![0]);
    await user.click(confirm);
    expect(await screen.findByRole('button', { name: 'Cadastrar edição' })).toBeInTheDocument();
  });

  it('não oferece excluir edição publicada', async () => {
    renderAt('/admin/edicoes/3');
    await screen.findByRole('button', { name: 'Encerrar edição' });
    expect(screen.queryByRole('button', { name: 'Excluir edição' })).not.toBeInTheDocument();
  });

  it('publica a edição e salva as ODS habilitadas', async () => {
    // Só uma edição fica publicada por vez: encerra a 3 antes de publicar a 7.
    await http.post('/api/admin/editions/3/close', { confirm: true });
    const user = renderAt('/admin/edicoes/7');

    const ods = await screen.findByLabelText('ODS 4 — Educação de Qualidade');
    expect(screen.getByLabelText('ODS 9 — Indústria, Inovação e Infraestrutura')).toBeChecked();
    await user.click(ods);
    await user.click(screen.getByRole('button', { name: 'Salvar ODS' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar ODS' })).toBeDisabled());
    expect(ods).toBeChecked();

    expect(screen.getByRole('button', { name: 'Publicar edital' })).toBeDisabled();
    await user.upload(
      screen.getByLabelText(/^Edital em PDF/),
      new File(['texto'], 'edital.pdf', { type: 'application/pdf' }),
    );
    expect(await screen.findByText(/não é um PDF válido/)).toBeInTheDocument();
    await user.upload(
      screen.getByLabelText(/^Edital em PDF/),
      new File(['%PDF-1.4'], 'edital.pdf', { type: 'application/pdf' }),
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Publicar edital' })).toBeEnabled(),
    );
    await user.click(screen.getByRole('button', { name: 'Publicar edital' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Publicar' }));
    expect(await screen.findByRole('button', { name: 'Encerrar edição' })).toBeInTheDocument();
  });

  it('limita a equipe a 20 integrantes', async () => {
    const user = renderAt('/admin/edicoes/7');
    const max = await screen.findByLabelText(/Máximo de integrantes/);
    await user.clear(max);
    await user.type(max, '21');
    await user.click(screen.getByRole('button', { name: 'Salvar dados' }));
    expect(screen.getByText('Máximo de 20 integrantes.')).toBeInTheDocument();
  });

  it('categoria com nome repetido mostra erro no campo', async () => {
    const user = renderAt('/admin/edicoes/7');
    await user.click(await screen.findByRole('tab', { name: 'Categorias' }));
    await user.click(await screen.findByRole('button', { name: 'Nova categoria' }));
    await user.type(screen.getByLabelText('Nome *'), 'Protótipos e Artefatos');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(
      await screen.findByText('Já existe categoria com este nome na edição.'),
    ).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Nome *'));
    await user.type(screen.getByLabelText('Nome *'), 'Software');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByRole('cell', { name: 'Software' })).toBeInTheDocument();
  });

  it('encerra a edição publicada após confirmação', async () => {
    const user = renderAt('/admin/edicoes/3');
    await user.click(await screen.findByRole('button', { name: 'Encerrar edição' }));
    const dialog = screen.getByRole('dialog', { name: 'Encerrar a edição?' });
    const confirm = within(dialog).getByRole('button', { name: 'Encerrar edição' });
    // A ação não tem volta: só libera depois de digitar a frase pedida.
    expect(confirm).toBeDisabled();
    const field = within(dialog).getByLabelText(/^Digite ENCERRAR/);
    await user.type(field, field.closest('div')!.textContent!.match(/ENCERRAR \d{4}/)![0]);
    await user.click(confirm);
    expect(await screen.findByText('Edição encerrada')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salvar dados' })).toBeDisabled();
  });

  it('ODS e desafios têm uma aba por item e seguem a "Edição atual" do cabeçalho', async () => {
    const user = renderAt('/admin/ods-desafios');
    // Padrão: a edição em configuração (2027), na aba ODS.
    expect(await screen.findByRole('heading', { name: 'ODS habilitadas' })).toBeInTheDocument();
    expect(screen.queryByRole('cell', { name: 'Protótipos e Artefatos' })).not.toBeInTheDocument();

    // Cada aba mostra a contagem do seu item.
    expect(await screen.findByRole('tab', { name: /^ODS\s*1$/ })).toBeInTheDocument();
    expect(await screen.findByRole('tab', { name: /^Categorias\s*1$/ })).toBeInTheDocument();
    expect(await screen.findByRole('tab', { name: /^Desafios\s*1$/ })).toBeInTheDocument();
    expect(await screen.findByRole('tab', { name: /^Catálogo de ODS\s*3$/ })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /^Categorias/ }));
    expect(await screen.findByRole('cell', { name: 'Protótipos e Artefatos' })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /^Desafios/ }));
    expect(await screen.findByText('Reduzir o desperdício de água no campus.')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /^Categorias/ }));
    await user.selectOptions(screen.getByLabelText('Edição atual'), '3');
    expect(await screen.findByText('Nenhuma categoria cadastrada')).toBeInTheDocument();
    expect(screen.getByText(/As equipes escolhem uma categoria/)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Cadastrar primeira categoria' }),
    ).toBeInTheDocument();
  });

  it('abre na aba pedida pelo endereço', async () => {
    renderAt('/admin/ods-desafios?aba=desafios');
    expect(await screen.findByText('Reduzir o desperdício de água no campus.')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /^Desafios/ })).toHaveAttribute('data-state', 'active');
  });

  describe('seleção de ODS', () => {
    it('mostra o contador, busca por nome e filtra por selecionadas', async () => {
      const user = renderAt('/admin/edicoes/7');
      expect(await screen.findByText('1 de 3 selecionadas')).toBeInTheDocument();

      await user.type(screen.getByLabelText('Buscar ODS'), 'educacao');
      expect(screen.getByLabelText('ODS 4 — Educação de Qualidade')).toBeInTheDocument();
      expect(screen.queryByLabelText(/^ODS 9/)).not.toBeInTheDocument();
      await user.clear(screen.getByLabelText('Buscar ODS'));
      await user.type(screen.getByLabelText('Buscar ODS'), 'zzz');
      expect(screen.getByText('Nenhuma ODS encontrada para essa busca.')).toBeInTheDocument();
      await user.clear(screen.getByLabelText('Buscar ODS'));

      await user.click(screen.getByRole('button', { name: 'Não selecionadas' }));
      expect(screen.getAllByRole('checkbox')).toHaveLength(2);
    });

    it('seleciona todas, mostra o que mudou e cancela', async () => {
      const user = renderAt('/admin/edicoes/7');
      await screen.findByText('1 de 3 selecionadas');
      expect(screen.getByText('Tudo salvo')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Selecionar todas' }));
      expect(screen.getByText('3 de 3 selecionadas')).toBeInTheDocument();
      expect(screen.getByText('Alterações não salvas')).toBeInTheDocument();
      expect(screen.getByText('2 novas, 0 removidas')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Cancelar' }));
      expect(screen.getByText('1 de 3 selecionadas')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Salvar ODS' })).toBeDisabled();
    });

    it('ODS usada por desafio fica travada e "Limpar" não a remove', async () => {
      const user = renderAt('/admin/edicoes/7');
      const used = await screen.findByLabelText('ODS 9 — Indústria, Inovação e Infraestrutura');
      expect(used).toBeDisabled();
      expect(used).toBeChecked();
      expect(screen.getByText(/Usada em 1 desafio/)).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Limpar' }));
      expect(used).toBeChecked();
      expect(screen.getByText('1 de 3 selecionadas')).toBeInTheDocument();
    });
  });
});
