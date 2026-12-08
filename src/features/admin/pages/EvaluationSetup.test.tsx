import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ReactNode } from 'react';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { http as mswHttp, HttpResponse } from 'msw';
import { AuthProvider } from '@/features/auth';
import { server } from '@/mocks/server';
import { http } from '@/shared/lib/http';
import {
  PageHeaderContentContext,
  PageHeaderSetterContext,
  type PageHeaderContent,
} from '@/shared/lib/page-header';
import { resetAdminEditionSelection } from '../hooks/useAdminEdition';
import { CriteriaRubricsPage } from './CriteriaRubricsPage';
import { StageEvaluationPage } from './StageEvaluationPage';
import { StageFormPage } from './StageFormPage';
import { StagesPage } from './StagesPage';

/** Mostra o que a página manda para o cabeçalho do layout (título, sobretítulo e ações). */
function HeaderProbe({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<PageHeaderContent | null>(null);
  return (
    <PageHeaderSetterContext.Provider value={setContent}>
      <PageHeaderContentContext.Provider value={content}>
        {content && (
          <header>
            {content.eyebrow && <span>{content.eyebrow}</span>}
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
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            {/* Como no AppLayout: o cabeçalho fica na rota de layout e enxerga os parâmetros da página. */}
            <Route
              element={
                <HeaderProbe>
                  <Outlet />
                </HeaderProbe>
              }
            >
              <Route path="/admin" element={<p>Início da administração</p>} />
              <Route path="/admin/etapas" element={<StagesPage />} />
              <Route path="/admin/etapas/nova" element={<StageFormPage />} />
              <Route path="/admin/etapas/:stageId" element={<StageFormPage />} />
              <Route path="/admin/criterios-rubricas" element={<CriteriaRubricsPage />} />
              <Route path="/admin/etapas/:stageId/avaliacao" element={<StageEvaluationPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

const rowOf = (text: string) => within(screen.getByText(text).closest('tr')!);

describe('Configuração da avaliação (administração)', () => {
  beforeEach(async () => {
    resetAdminEditionSelection();
    await http.post('/api/auth/sessions/password', {
      email: 'admin@exemplo.com',
      password: '123456',
    });
  });

  it('lista as etapas da edição em configuração com o resumo da pontuação', async () => {
    renderAt('/admin/etapas');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Etapas da edição' }),
    ).toBeVisible();
    expect(screen.getByText('ADMINISTRAÇÃO / ETAPAS')).toBeInTheDocument();
    expect(await screen.findByLabelText('Edição atual')).toHaveValue('7');
    expect(screen.getByText('Em configuração')).toBeInTheDocument();

    expect(await screen.findByText('1 · Ideação')).toBeInTheDocument();
    const entrega = rowOf('3 · Entrega');
    expect(entrega.getByText('03/05 a 14/05/2027')).toBeInTheDocument();
    expect(entrega.getByText('Resultado e evidências')).toBeInTheDocument();
    expect(entrega.getByText('3,0')).toBeInTheDocument();
    expect(entrega.getByRole('link', { name: 'Editar Entrega' })).toHaveAttribute(
      'href',
      '/admin/etapas/73',
    );
    expect(entrega.getByRole('link', { name: 'Configurar avaliação de Entrega' })).toHaveAttribute(
      'href',
      '/admin/etapas/73/avaliacao',
    );
    expect(entrega.getByText('Rubricas: 0 de 1')).toBeInTheDocument();
    const apresentacao = rowOf('4 · Apresentação');
    expect(apresentacao.getByText(/Clareza da apresentação, Domínio/)).toBeVisible();
    expect(apresentacao.getByText('Rubricas: 2 de 3')).toBeInTheDocument();

    expect(screen.getByText('10,0 / 10,0')).toBeInTheDocument();
    expect(screen.getByText('Soma exata atendida')).toBeInTheDocument();
    expect(screen.getByText('1–4 de 4 etapas')).toBeInTheDocument();
    expect(screen.getByText('Cronologia e pontuação válidas')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cadastrar etapa' })).toHaveAttribute(
      'href',
      '/admin/etapas/nova',
    );
  });

  it('rejeita prazo posterior à avaliação técnica e salva a data corrigida', async () => {
    const user = userEvent.setup({ delay: null });
    renderAt('/admin/etapas/73');

    // Espera o formulário montar: durante o carregamento a trilha é outro elemento.
    const end = await screen.findByLabelText('Fim *');
    expect(end).toHaveValue('2027-05-14');
    expect(
      screen.getByText('Entrega • 3ª etapa • Configuração salva: 03/05 a 14/05/2027.'),
    ).toBeInTheDocument();
    const save = screen.getByRole('button', { name: 'Salvar etapa' });
    expect(save).toBeDisabled();

    fireEvent.change(end, { target: { value: '2027-05-30' } });
    expect(await screen.findByText('Deve ocorrer antes de 28/05/2027.')).toBeInTheDocument();
    expect(screen.getByText('Cronologia inválida')).toBeInTheDocument();
    expect(
      screen.getByText(/O prazo proposto de 30\/05 é posterior à avaliação técnica/),
    ).toHaveTextContent(
      'Defina uma data entre 03/05 e 27/05/2027. O prazo salvo permanece 14/05/2027.',
    );
    expect(save).toBeDisabled();
    expect(
      screen.getByRole('heading', { name: 'Prazos da etapa • alteração não salva' }),
    ).toBeVisible();

    fireEvent.change(end, { target: { value: '2027-05-13' } });
    expect(screen.queryByText('Cronologia inválida')).not.toBeInTheDocument();
    expect(save).toBeEnabled();
    await user.click(save);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Etapas da edição' }),
    ).toBeVisible();
    expect(await screen.findByText('03/05 a 13/05/2027')).toBeInTheDocument();
  });

  it('define os campos de entrega da etapa e manda no corpo do PATCH', async () => {
    const user = userEvent.setup({ delay: null });
    let body: { submission_fields?: unknown[] } = {};
    server.use(
      mswHttp.patch('*/api/admin/stages/73', async ({ request }) => {
        body = (await request.json()) as typeof body;
        return HttpResponse.json({ id: 73 });
      }),
    );
    renderAt('/admin/etapas/73');

    await screen.findByLabelText('Fim *');
    await user.click(screen.getByRole('button', { name: 'Adicionar campo de entrega' }));
    await user.type(screen.getByLabelText('Nome do campo 1 *'), 'Link do repositório');
    await user.click(screen.getByRole('button', { name: 'Adicionar campo de entrega' }));
    await user.selectOptions(screen.getByLabelText('Tipo do campo 2'), 'FILE');
    await user.type(screen.getByLabelText('Nome do campo 2 *'), 'Relatório');
    await user.type(screen.getByLabelText('Formatos do campo 2'), 'pdf');
    await user.type(screen.getByLabelText('Tamanho máximo (MB) do campo 2'), '5');
    await user.click(screen.getByRole('button', { name: 'Salvar etapa' }));

    await waitFor(() => expect(body.submission_fields).toHaveLength(2));
    expect(body.submission_fields?.[1]).toMatchObject({
      kind: 'FILE',
      label: 'Relatório',
      formats: 'pdf',
      max_size_mb: 5,
    });
  });

  it('cadastro: bloqueia salvar enquanto faltam dados e quando a soma passa de 10,0', async () => {
    renderAt('/admin/etapas/nova');

    expect(await screen.findByLabelText('Ordem *')).toHaveValue('5');
    expect(screen.getByLabelText('Status')).toHaveValue('Planejada');
    expect(screen.getByRole('button', { name: 'Salvar etapa' })).toBeDisabled();
    expect(
      screen.getByText(
        'Preencha os campos obrigatórios e ajuste a distribuição para manter o total de 10,0.',
      ),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Pontuação máxima *'), { target: { value: '1,0' } });
    expect(
      await screen.findByText('A soma das etapas passaria de 10,0 (ficaria 11,0).'),
    ).toBeInTheDocument();
    expect(screen.getByText(/^As outras 4 etapas pontuadas somam 10,0/)).toBeInTheDocument();
    expect(screen.queryByText('Critérios vinculados *')).not.toBeInTheDocument();
  });

  it('etapas: a distribuição dos pontos só salva com soma exata', async () => {
    renderAt('/admin/etapas');

    const save = await screen.findByRole('button', { name: 'Salvar pontuações' });
    expect(save).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Entrega *'), { target: { value: '3,5' } });
    expect(await screen.findByText('A soma excede o total.')).toBeInTheDocument();
    expect(screen.getByText('Não é possível salvar: soma de 10,5 pontos')).toBeInTheDocument();
    expect(
      screen.getByText('Salvar bloqueado até que a soma seja exatamente 10,0 pontos.'),
    ).toBeInTheDocument();
    expect(save).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Descartar alterações' }));
    expect(screen.getByLabelText('Entrega *')).toHaveValue('3,0');
  });

  it('catálogo: só nome e descrição, com as etapas em que o critério é usado', async () => {
    const user = userEvent.setup({ delay: null });
    renderAt('/admin/criterios-rubricas');

    expect(await screen.findByText('1–6 de 6 critérios')).toBeInTheDocument();
    expect(
      rowOf('Clareza da apresentação').getByRole('link', { name: 'Apresentação' }),
    ).toHaveAttribute('href', '/admin/etapas/74/avaliacao');

    await user.click(screen.getByRole('button', { name: 'Editar Clareza da apresentação' }));
    expect(screen.getByText('Critério selecionado: Clareza da apresentação')).toBeInTheDocument();
    expect(screen.queryByLabelText('Pontuação máxima')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Etapa')).not.toBeInTheDocument();
  });

  it('catálogo: o desempate fica logo abaixo e salva pela API', async () => {
    const user = userEvent.setup({ delay: null });
    renderAt('/admin/criterios-rubricas');

    expect(await screen.findByText('Nenhum critério de desempate.')).toBeInTheDocument();
    await user.selectOptions(
      screen.getByLabelText('Adicionar critério'),
      'Clareza da apresentação',
    );
    await user.click(screen.getByRole('button', { name: 'Adicionar' }));
    await user.click(screen.getByRole('button', { name: 'Salvar desempate' }));

    expect(await screen.findByText(/sem desempate → Clareza da apresentação/)).toBeInTheDocument();
  });

  it('avaliação da etapa: pesos, conta da nota e rubrica inteira de uma vez', async () => {
    const user = userEvent.setup({ delay: null });
    let body: { items?: unknown[] } = {};
    server.use(
      mswHttp.put('*/api/admin/stages/74/criteria', async ({ request }) => {
        body = (await request.json()) as typeof body;
        return HttpResponse.json([]);
      }),
    );
    renderAt('/admin/etapas/74/avaliacao');

    expect(await screen.findByText('Rubricas: 2 de 3 completas')).toBeInTheDocument();
    const clareza = within(screen.getByLabelText('Peso de Clareza da apresentação').closest('tr')!);
    expect(clareza.getByLabelText('Peso de Clareza da apresentação')).toHaveValue('0,8');
    expect(clareza.getByText('até 0,8 pts (40%)')).toBeInTheDocument();
    // Exemplo começa em 80% do peso: (0,64 + 0,64 + 0,32) ÷ 2,0 × 2,0.
    expect(screen.getByText('Nota da etapa: 1,6 de 2,0 pontos')).toBeInTheDocument();

    // O peso pode passar do valor da etapa (D-02): vira só proporção.
    const weight = clareza.getByLabelText('Peso de Clareza da apresentação');
    await user.clear(weight);
    await user.type(weight, '10');
    expect(clareza.getByText('até 1,79 pts (89%)')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Salvar critérios' }));
    await waitFor(() => expect(body.items).toHaveLength(3));
    expect(body.items?.[0]).toEqual({ criterion_id: 704, max_score: '10.00' });

    // Abre sozinha a primeira rubrica incompleta, com os 4 níveis juntos: nome e faixa do Quadro 1.
    const form = within(screen.getByRole('form', { name: 'Rubrica de Domínio da proposta' }));
    expect(form.getByRole('group', { name: 'Insatisfatório (0 a 2,5)' })).toBeInTheDocument();
    expect(form.getByRole('group', { name: 'Excelente (7,5 a 10)' })).toBeInTheDocument();
    expect(form.queryByLabelText(/Pontuação/)).not.toBeInTheDocument();
    await user.type(
      form.getByLabelText('Descritor (Excelente)'),
      'Justifica escolhas e reconhece limitações.',
    );
    await user.click(form.getByRole('button', { name: 'Salvar rubrica do critério' }));
    expect(await screen.findByText('Rubricas: 3 de 3 completas')).toBeInTheDocument();
  });

  it('avaliação da etapa sem critérios: não mostra o selo de rubricas', async () => {
    server.use(mswHttp.get('*/api/admin/stages/71/criteria', () => HttpResponse.json([])));
    renderAt('/admin/etapas/71/avaliacao');

    expect(await screen.findByText('Vale 2,0 pontos')).toBeInTheDocument();
    expect(screen.queryByText(/^Rubricas:/)).not.toBeInTheDocument();
  });

  it('avaliação da etapa em edição publicada: texto do topo é de consulta', async () => {
    renderAt('/admin/etapas/31/avaliacao');

    expect(await screen.findByText('Configuração somente para consulta')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Entrega Preliminar vale 10,0 dos 10,0 pontos. Confira os critérios, os pesos e os níveis da rubrica.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Escolha os critérios/)).not.toBeInTheDocument();
  });

  it('edição publicada: configuração só para consulta', async () => {
    const user = userEvent.setup({ delay: null });
    renderAt('/admin/etapas');

    await user.selectOptions(await screen.findByLabelText('Edição atual'), '3');
    expect(await screen.findByText('Publicada')).toBeInTheDocument();
    expect(await screen.findByText('Configuração somente para consulta')).toBeInTheDocument();
    expect(await screen.findByText('1 · Entrega Preliminar')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Cadastrar etapa' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Consultar Entrega Preliminar' })).toBeVisible();
    // Na lista, trocar a edição não sai da página.
    expect(screen.getByRole('heading', { level: 1, name: 'Etapas da edição' })).toBeVisible();
    expect(screen.queryByText('Início da administração')).not.toBeInTheDocument();
  });

  it.each(['/admin/etapas/73', '/admin/etapas/74/avaliacao'])(
    'trocar a edição em %s volta para o início da administração',
    async (path) => {
      const user = userEvent.setup({ delay: null });
      renderAt(path);

      await user.selectOptions(await screen.findByLabelText('Edição atual'), '3');
      expect(await screen.findByText('Início da administração')).toBeInTheDocument();
    },
  );

  it('trocar a edição no cadastro de etapa nova não sai da página', async () => {
    const user = userEvent.setup({ delay: null });
    renderAt('/admin/etapas/nova');

    await user.selectOptions(await screen.findByLabelText('Edição atual'), '3');
    expect(await screen.findByText('Publicada')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Cadastrar etapa' })).toBeVisible();
    expect(screen.queryByText('Início da administração')).not.toBeInTheDocument();
  });
});
