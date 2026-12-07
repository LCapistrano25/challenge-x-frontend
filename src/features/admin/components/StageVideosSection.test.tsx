import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http as mswHttp, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/features/auth';
import { server } from '@/mocks/server';
import { http } from '@/shared/lib/http';
import { resetAdminEditionSelection } from '../hooks/useAdminEdition';
import { StageFormPage } from '../pages/StageFormPage';

function renderStage(stageId: number) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter initialEntries={[`/admin/etapas/${stageId}`]}>
          <Routes>
            <Route path="/admin/etapas" element={<p>Lista de etapas</p>} />
            <Route path="/admin/etapas/:stageId" element={<StageFormPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
  return userEvent.setup({ delay: null });
}

const section = async () =>
  within(await screen.findByRole('form', { name: 'Vídeos de orientação' }, { timeout: 5000 }));
const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

/** Corpos enviados ao PUT; o mock padrão continua respondendo. */
function spyVideos() {
  const bodies: unknown[] = [];
  server.events.on('request:start', async ({ request }) => {
    if (request.method === 'PUT' && request.url.endsWith('/videos')) {
      bodies.push(await request.clone().json());
    }
  });
  return bodies;
}

describe('Vídeos de orientação da etapa (admin)', () => {
  beforeEach(async () => {
    resetAdminEditionSelection();
    await http.post('/api/auth/sessions/password', {
      email: 'admin@exemplo.com',
      password: '123456',
    });
  });
  afterEach(() => server.events.removeAllListeners());

  it('adiciona, salva com botão próprio e remove, também com a edição publicada', async () => {
    const bodies = spyVideos();
    const user = renderStage(31);
    const videos = await section();

    expect(screen.getByLabelText('Nome *')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Salvar etapa' })).not.toBeInTheDocument();
    expect(videos.getByText('Nenhum vídeo cadastrado.')).toBeInTheDocument();
    expect(videos.getByRole('button', { name: 'Salvar vídeos' })).toBeDisabled();

    await user.click(videos.getByRole('button', { name: 'Adicionar vídeo' }));
    fill('Título do vídeo 1 *', '  Como montar o pitch  ');
    fill('Link do vídeo 1 *', 'HTTPS://youtu.be/abc');
    await user.click(videos.getByRole('button', { name: 'Salvar vídeos' }));

    await waitFor(() =>
      expect(videos.getByRole('button', { name: 'Salvar vídeos' })).toBeDisabled(),
    );
    expect(bodies).toEqual([
      { videos: [{ title: 'Como montar o pitch', url: 'HTTPS://youtu.be/abc' }] },
    ]);
    expect(screen.getByLabelText('Título do vídeo 1 *')).toHaveValue('Como montar o pitch');

    await user.click(videos.getByRole('button', { name: 'Remover vídeo 1' }));
    await user.click(videos.getByRole('button', { name: 'Salvar vídeos' }));
    expect(await videos.findByText('Nenhum vídeo cadastrado.')).toBeInTheDocument();
    await waitFor(() => expect(bodies[1]).toEqual({ videos: [] }));
  });

  it('valida título e link antes de enviar', async () => {
    const bodies = spyVideos();
    const user = renderStage(31);
    const videos = await section();

    await user.click(videos.getByRole('button', { name: 'Adicionar vídeo' }));
    fill('Link do vídeo 1 *', 'javascript:alert(1)');
    await user.click(videos.getByRole('button', { name: 'Salvar vídeos' }));

    expect(videos.getByText('Informe o título.')).toBeInTheDocument();
    expect(videos.getByText('Informe um link http:// ou https://.')).toBeInTheDocument();
    expect(bodies).toEqual([]);
  });

  it('mostra no campo e no bloco os erros da API', async () => {
    let details: unknown = { videos: { '0': { title: ['Este campo não pode ser em branco.'] } } };
    server.use(
      mswHttp.put('*/api/admin/stages/31/videos', () =>
        HttpResponse.json(
          { error: { code: 'validation_error', message: 'Dados inválidos.', details } },
          { status: 400 },
        ),
      ),
    );
    const user = renderStage(31);
    const videos = await section();
    await user.click(videos.getByRole('button', { name: 'Adicionar vídeo' }));
    fill('Título do vídeo 1 *', 'Pitch');
    fill('Link do vídeo 1 *', 'https://youtu.be/abc');
    await user.click(videos.getByRole('button', { name: 'Salvar vídeos' }));

    expect(await videos.findByText('Este campo não pode ser em branco.')).toBeInTheDocument();
    expect(screen.getByLabelText('Título do vídeo 1 *')).toHaveAttribute('aria-invalid', 'true');

    details = { videos: ['Vídeo 1: informe um link http ou https.'] };
    await user.click(videos.getByRole('button', { name: 'Salvar vídeos' }));
    expect(await videos.findByText('Vídeo 1: informe um link http ou https.')).toBeInTheDocument();
    expect(videos.queryByText('Este campo não pode ser em branco.')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Título do vídeo 1 *')).toHaveValue('Pitch');
  });

  it('limita a 10 vídeos', async () => {
    const user = renderStage(31);
    const videos = await section();
    const add = videos.getByRole('button', { name: 'Adicionar vídeo' });

    for (let i = 0; i < 10; i += 1) await user.click(add);

    expect(add).toBeDisabled();
    expect(videos.getByText('Limite de 10 vídeos.')).toBeInTheDocument();
  });

  it('salvar a etapa em configuração não envia nem apaga os vídeos', async () => {
    const saved = [{ title: 'Canvas', url: 'https://exemplo.com/canvas' }];
    await http.post('/api/auth/sessions/password', {
      email: 'admin@exemplo.com',
      password: '123456',
    });
    await http.put('/api/admin/stages/72/videos', { videos: saved });
    let patch: Record<string, unknown> | undefined;
    server.events.on('request:start', async ({ request }) => {
      if (request.method === 'PATCH') patch = (await request.clone().json()) as typeof patch;
    });
    const user = renderStage(72);
    await section();

    fill('Nome *', 'Desenvolvimento da solução');
    await user.click(screen.getByRole('button', { name: 'Salvar etapa' }));

    expect(await screen.findByText('Lista de etapas')).toBeInTheDocument();
    expect(patch).toBeDefined();
    expect(patch).not.toHaveProperty('videos');
    expect((await http.get('/api/admin/stages/72')).data.videos).toEqual(saved);
  });

  it('"Salvar etapa" com vídeo não salvo pede confirmação antes de descartar', async () => {
    let patches = 0;
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'PATCH') patches += 1;
    });
    const user = renderStage(72);
    const videos = await section();
    await user.click(videos.getByRole('button', { name: 'Adicionar vídeo' }));
    fill('Título do vídeo 1 *', 'Rascunho');
    fill('Nome *', 'Desenvolvimento da solução');

    await user.click(screen.getByRole('button', { name: 'Salvar etapa' }));
    let dialog = within(screen.getByRole('dialog', { name: 'Vídeos não salvos' }));
    await user.click(dialog.getByRole('button', { name: 'Voltar aos vídeos' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Título do vídeo 1 *')).toHaveValue('Rascunho');
    expect(patches).toBe(0);

    await user.click(screen.getByRole('button', { name: 'Salvar etapa' }));
    dialog = within(screen.getByRole('dialog', { name: 'Vídeos não salvos' }));
    await user.click(dialog.getByRole('button', { name: 'Salvar etapa e descartar' }));
    expect(await screen.findByText('Lista de etapas')).toBeInTheDocument();
    expect(patches).toBe(1);
  });

  it('recusa da API sem índice marca só os links que mudaram', async () => {
    await http.put('/api/admin/stages/31/videos', {
      videos: [{ title: 'Canvas', url: 'https://exemplo.com/canvas' }],
    });
    server.use(
      mswHttp.put('*/api/admin/stages/31/videos', () =>
        HttpResponse.json(
          {
            error: {
              code: 'validation_error',
              message: 'Dados inválidos.',
              details: { videos: ['Informe um link http ou https de até 500 caracteres.'] },
            },
          },
          { status: 400 },
        ),
      ),
    );
    const user = renderStage(31);
    const videos = await section();
    await user.click(videos.getByRole('button', { name: 'Adicionar vídeo' }));
    fill('Título do vídeo 2 *', 'Pitch');
    fill('Link do vídeo 2 *', 'https://exemplo.com/pitch');
    await user.click(videos.getByRole('button', { name: 'Salvar vídeos' }));

    expect(
      await videos.findByText('A API recusou a lista; confira este link.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Link do vídeo 2 *')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Link do vídeo 1 *')).not.toHaveAttribute('aria-invalid');
    expect(
      videos.getByText('Informe um link http ou https de até 500 caracteres.'),
    ).toBeInTheDocument();
  });

  it('edição encerrada: só consulta', async () => {
    const editions = (await http.get('/api/admin/editions')).data as { id: number }[];
    server.use(
      mswHttp.get('*/api/admin/editions', () =>
        HttpResponse.json(
          editions.map((item) => (item.id === 3 ? { ...item, status: 'CLOSED' } : item)),
        ),
      ),
    );
    renderStage(31);
    const videos = await section();

    expect(videos.queryByRole('button', { name: 'Adicionar vídeo' })).not.toBeInTheDocument();
    expect(videos.queryByRole('button', { name: 'Salvar vídeos' })).not.toBeInTheDocument();
  });
});
