import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { CreateTeamCard, type CreateTeamCardProps } from './CreateTeamCard';

function renderCard(
  props: Partial<CreateTeamCardProps> = {},
  queries: { retry: number | false; retryDelay?: number } = { retry: false },
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries, mutations: { retry: false } },
  });
  const { container } = render(
    <QueryClientProvider client={queryClient}>
      <CreateTeamCard studentName="João Silva" maxMembers={6} minMembers={2} {...props} />
    </QueryClientProvider>,
  );
  return container;
}

/** Conta as chamadas a GET /api/me/invitable-students, com o termo de cada uma. */
function spySearch() {
  const terms: string[] = [];
  server.events.on('request:start', ({ request }) => {
    const url = new URL(request.url);
    if (url.pathname.endsWith('/api/me/invitable-students'))
      terms.push(url.searchParams.get('search') ?? '');
  });
  return terms;
}

const searchButton = () => screen.getByRole('button', { name: 'Buscar colegas' });

async function openSearch(user: ReturnType<typeof userEvent.setup>) {
  await user.click(searchButton());
  return within(await screen.findByRole('dialog', { name: 'Buscar colegas' }));
}

/** Deixa rodar os setTimeout(0) do fechamento (card e Radix) antes de conferir o foco. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('CreateTeamCard — popup "Buscar colegas"', () => {
  afterEach(() => server.events.removeAllListeners());

  it('com menos de 3 letras (mesmo com espaços em volta) não chama a API', async () => {
    const terms = spySearch();
    const user = userEvent.setup();
    renderCard();
    const dialog = await openSearch(user);
    const field = dialog.getByLabelText('Nome do colega');

    await user.type(field, '  Ma  ');
    await new Promise((resolve) => setTimeout(resolve, 400)); // passa o debounce
    expect(terms).toEqual([]);
    expect(dialog.queryByRole('list', { name: 'Colegas encontrados' })).not.toBeInTheDocument();

    await user.clear(field);
    await user.type(field, 'Mar');
    expect(await dialog.findByRole('button', { name: 'Adicionar Maria Souza' })).toBeEnabled();
    expect(terms).toEqual(['Mar']);
  });

  it('ao abrir, o foco vai para o campo "Nome do colega"', async () => {
    const user = userEvent.setup();
    renderCard();
    const dialog = await openSearch(user);

    await waitFor(() => expect(dialog.getByLabelText('Nome do colega')).toHaveFocus());
  });

  it('no limite de buscas (429) mostra texto claro e não repete a chamada', async () => {
    const terms = spySearch();
    server.use(
      http.get('*/api/me/invitable-students', () =>
        HttpResponse.json(
          {
            error: {
              code: 'throttled',
              message: 'Pedido foi suprimido. Espera-se que esteja diponível em 52 segundos.',
            },
          },
          { status: 429, headers: { 'Retry-After': '52' } },
        ),
      ),
    );
    const user = userEvent.setup();
    // Mesmo padrão de produção (retry: 1), sem espera entre tentativas.
    renderCard({}, { retry: 1, retryDelay: 0 });
    const dialog = await openSearch(user);

    await user.type(dialog.getByLabelText('Nome do colega'), 'Mar');

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Muitas buscas seguidas. Aguarde um minuto e tente de novo.',
    );
    await settle();
    expect(terms).toEqual(['Mar']);
  });

  it('fechar pelo Esc devolve o foco ao botão "Buscar colegas"', async () => {
    const user = userEvent.setup();
    renderCard();
    await openSearch(user);

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await settle();
    expect(searchButton()).toHaveFocus();
  });

  it('fechar pelo X ou por "Concluir" devolve o foco ao botão "Buscar colegas"', async () => {
    const user = userEvent.setup();
    renderCard();

    let dialog = await openSearch(user);
    await user.click(dialog.getByRole('button', { name: 'Fechar' }));
    await settle();
    expect(searchButton()).toHaveFocus();

    dialog = await openSearch(user);
    await user.click(dialog.getByRole('button', { name: 'Concluir' }));
    await settle();
    expect(searchButton()).toHaveFocus();
  });

  it('depois de "Adicionar", o foco continua dentro do popup', async () => {
    const user = userEvent.setup();
    renderCard();
    const dialog = await openSearch(user);
    await user.type(dialog.getByLabelText('Nome do colega'), 'Mari');

    await user.click(await dialog.findByRole('button', { name: 'Adicionar Maria Souza' }));

    await settle();
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement);
  });

  it('remover um convidado devolve o foco ao botão e atualiza a contagem', async () => {
    const user = userEvent.setup();
    renderCard();
    const dialog = await openSearch(user);
    await user.type(dialog.getByLabelText('Nome do colega'), 'Mari');
    await user.click(await dialog.findByRole('button', { name: 'Adicionar Maria Souza' }));
    await user.click(dialog.getByRole('button', { name: 'Concluir' }));
    expect(screen.getByText('1 de 5')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remover Maria Souza' }));

    expect(searchButton()).toHaveFocus();
    expect(screen.getByText('0 de 5')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Colegas convidados' })).not.toBeInTheDocument();
  });

  it('com o máximo já escolhido, ao reabrir todo "Adicionar" vem desabilitado', async () => {
    const user = userEvent.setup();
    renderCard({ maxMembers: 2, minMembers: 2 });
    let dialog = await openSearch(user);
    await user.type(dialog.getByLabelText('Nome do colega'), 'Mari');
    await user.click(await dialog.findByRole('button', { name: 'Adicionar Mariana Lima' }));
    await user.click(dialog.getByRole('button', { name: 'Concluir' }));

    dialog = await openSearch(user);
    expect(dialog.getByText('1 de 1 escolhidos')).toBeInTheDocument();
    await user.type(dialog.getByLabelText('Nome do colega'), 'Mari');
    expect(await dialog.findByRole('button', { name: 'Adicionar Maria Souza' })).toBeDisabled();
    expect(dialog.getByText('Na lista')).toBeInTheDocument();
    expect(dialog.getByText('Você já escolheu o máximo de colegas.')).toBeInTheDocument();
  });

  it('sem colegas, o envio não chama a API e o erro aponta para "Buscar colegas"', async () => {
    let posted = false;
    server.use(
      http.post('*/api/teams', () => {
        posted = true;
        return HttpResponse.json({ id: 1, name: 'X' }, { status: 201 });
      }),
    );
    const user = userEvent.setup();
    renderCard();

    await user.type(screen.getByLabelText('Nome da equipe *'), 'Equipe Aurora');
    await user.click(screen.getByRole('button', { name: 'Criar equipe' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Convide ao menos 1 estudante para criar a equipe.',
    );
    expect(searchButton()).toHaveAccessibleDescription(
      'Convide ao menos 1 estudante para criar a equipe.',
    );
    expect(posted).toBe(false);
  });

  it('o erro team_invitations_required some ao adicionar um colega', async () => {
    server.use(
      http.post('*/api/teams', () =>
        HttpResponse.json(
          { error: { code: 'team_invitations_required', message: 'Convide mais alunos.' } },
          { status: 400 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderCard();
    await user.type(screen.getByLabelText('Nome da equipe *'), 'Equipe Aurora');
    let dialog = await openSearch(user);
    await user.type(dialog.getByLabelText('Nome do colega'), 'Mari');
    await user.click(await dialog.findByRole('button', { name: 'Adicionar Maria Souza' }));
    await user.click(dialog.getByRole('button', { name: 'Concluir' }));
    await user.click(screen.getByRole('button', { name: 'Criar equipe' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Convide mais alunos.');

    dialog = await openSearch(user);
    await user.type(dialog.getByLabelText('Nome do colega'), 'Mari');
    await user.click(await dialog.findByRole('button', { name: 'Adicionar Mariana Lima' }));
    await user.click(dialog.getByRole('button', { name: 'Concluir' }));

    expect(screen.queryByText('Convide mais alunos.')).not.toBeInTheDocument();
    expect(searchButton()).toHaveAccessibleDescription('Convide de 1 a 5 colegas.');
  });

  it('depois de criar, a lista de convidados volta vazia', async () => {
    const onCreated = vi.fn();
    server.use(
      http.post('*/api/teams', () =>
        HttpResponse.json({ id: 99, name: 'Equipe Aurora' }, { status: 201 }),
      ),
    );
    const user = userEvent.setup();
    renderCard({ onCreated });
    await user.type(screen.getByLabelText('Nome da equipe *'), 'Equipe Aurora');
    const dialog = await openSearch(user);
    await user.type(dialog.getByLabelText('Nome do colega'), 'Mari');
    await user.click(await dialog.findByRole('button', { name: 'Adicionar Maria Souza' }));
    await user.click(dialog.getByRole('button', { name: 'Concluir' }));

    await user.click(screen.getByRole('button', { name: 'Criar equipe' }));

    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1));
    expect(screen.getByText('0 de 5')).toBeInTheDocument();
    expect(screen.getByLabelText('Nome da equipe *')).toHaveValue('');
  });

  it('bloqueado (prazo encerrado), não abre o popup', async () => {
    const user = userEvent.setup();
    renderCard({ disabled: true });

    expect(searchButton()).toBeDisabled();
    await user.click(searchButton());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('não sobra nada do convite por e-mail no cartão nem no popup', async () => {
    const user = userEvent.setup();
    const container = renderCard();

    expect(container).not.toHaveTextContent(/e-mail/i);
    expect(container.querySelector('textarea')).toBeNull();
    expect(container.querySelector('input[type="email"]')).toBeNull();

    await openSearch(user);
    expect(screen.getByRole('dialog')).not.toHaveTextContent(/e-mail/i);
  });
});

describe('CreateTeamCard — prazo muda com o popup aberto', () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  function Harness({ disabled }: { disabled: boolean }) {
    return (
      <QueryClientProvider client={queryClient}>
        <CreateTeamCard maxMembers={6} minMembers={2} disabled={disabled} />
      </QueryClientProvider>
    );
  }

  it('popup fechado pelo encerramento não reabre sozinho quando o prazo é prorrogado', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Harness disabled={false} />);
    await user.click(searchButton());
    expect(await screen.findByRole('dialog', { name: 'Buscar colegas' })).toBeInTheDocument();

    rerender(<Harness disabled />); // prazo encerrou (refetch do painel)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(<Harness disabled={false} />); // prazo prorrogado
    await settle();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('popup fechado pelo bloqueio leva o foco ao título do cartão, não ao body', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Harness disabled={false} />);
    await user.click(searchButton());
    await screen.findByRole('dialog', { name: 'Buscar colegas' });

    rerender(<Harness disabled />);
    await settle();
    expect(screen.getByRole('heading', { name: 'Criar uma equipe' })).toHaveFocus();
  });
});

describe('CreateTeamCard — depois do fechamento pelo bloqueio', () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  function Harness({ disabled }: { disabled: boolean }) {
    return (
      <QueryClientProvider client={queryClient}>
        <button type="button">Fora do cartão</button>
        <CreateTeamCard maxMembers={6} minMembers={2} disabled={disabled} />
      </QueryClientProvider>
    );
  }

  it('desbloqueado de novo, "Buscar colegas" reabre o popup e mantém os escolhidos', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Harness disabled={false} />);
    const dialog = await openSearch(user);
    await user.type(dialog.getByLabelText('Nome do colega'), 'Mari');
    await user.click(await dialog.findByRole('button', { name: 'Adicionar Maria Souza' }));

    rerender(<Harness disabled />);
    await settle();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Maria Souza')).toBeInTheDocument();
    expect(screen.getByText('1 de 5')).toBeInTheDocument();

    rerender(<Harness disabled={false} />);
    await settle();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const reopened = await openSearch(user);
    expect(reopened.getByLabelText('Nome do colega')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await settle();
    expect(searchButton()).toHaveFocus();
    expect(screen.getByText('Maria Souza')).toBeInTheDocument();
  });

  it('bloqueio sem popup aberto não tira o foco de onde ele está', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Harness disabled={false} />);
    await openSearch(user);
    await user.keyboard('{Escape}');
    await settle();

    const outside = screen.getByRole('button', { name: 'Fora do cartão' });
    outside.focus();
    rerender(<Harness disabled />);
    await settle();
    expect(outside).toHaveFocus();

    rerender(<Harness disabled={false} />);
    await settle();
    expect(outside).toHaveFocus();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('bloquear e desbloquear antes do foco ir ao título não reabre nem quebra', async () => {
    const user = userEvent.setup();
    const { rerender, unmount } = render(<Harness disabled={false} />);
    await openSearch(user);

    rerender(<Harness disabled />);
    rerender(<Harness disabled={false} />);
    await settle();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Criar uma equipe' })).toHaveFocus();
    expect(searchButton()).toBeEnabled();

    await openSearch(user);
    rerender(<Harness disabled />);
    unmount(); // cartão sai da tela (aluno ganhou equipe) antes do setTimeout do foco
    await settle();
  });
});
