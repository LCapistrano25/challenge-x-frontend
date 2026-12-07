import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http as mswHttp, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { routes } from '@/app/router/routes';
import { AuthProvider } from '@/features/auth';
import { server } from '@/mocks/server';
import { http } from '@/shared/lib/http';

async function renderEvaluator(path: string) {
  await http.post('/api/auth/sessions/password', {
    email: 'avaliador@exemplo.com',
    password: '123456',
  });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

const ENDPOINT = '*/api/evaluator/finalists/:projectId/final-evaluation';

/** Campo de uma pergunta: o enunciado é a legenda do grupo. */
const field = (prompt: string, label: string) =>
  within(screen.getByRole('group', { name: new RegExp(`^${prompt}`) })).getByLabelText(label);
const PITCH = ['Clareza e qualidade do pitch', 'Nota atribuída *'] as const;

describe('Formulário de avaliação final', () => {
  it('exige todas as respostas antes da revisão', async () => {
    const user = userEvent.setup({ delay: null });
    await renderEvaluator('/avaliador/projetos/40/avaliar');

    await user.click(
      // 1º teste do arquivo: a rota lazy ainda está sendo importada.
      await screen.findByRole('button', { name: 'Revisar avaliação' }, { timeout: 5000 }),
    );

    expect(await screen.findByText('Informe a nota.')).toBeInTheDocument();
    expect(screen.getAllByText('Preencha a resposta.')).toHaveLength(2);
    expect(field(...PITCH)).toHaveFocus();
    expect(screen.queryByText('Revisão da avaliação')).not.toBeInTheDocument();
  });

  it('exige o parecer final para revisar, mas não para salvar o rascunho', async () => {
    const user = userEvent.setup({ delay: null });
    await renderEvaluator('/avaliador/projetos/40/avaliar');

    await screen.findByRole('button', { name: 'Revisar avaliação' }, { timeout: 5000 });
    await user.type(field(...PITCH), '7');
    await user.type(field('Conceito geral do projeto', 'Conceito *'), 'Bom');
    await user.type(field('Pontos fortes e sugestões', 'Resposta *'), 'Ok.');
    await user.type(screen.getByLabelText('Parecer final *'), '   ');
    await user.click(screen.getByRole('button', { name: 'Revisar avaliação' }));

    expect(await screen.findByText('Escreva o parecer final.')).toBeInTheDocument();
    expect(screen.getByLabelText('Parecer final *')).toHaveFocus();
    expect(screen.queryByText('Revisão da avaliação')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await waitFor(async () => {
      const { data } = await http.get('/api/evaluator/finalists/40/final-evaluation');
      expect(data.evaluation).toMatchObject({ status: 'PENDING', comment: null });
    });
  });

  it('recusa nota acima do máximo', async () => {
    const user = userEvent.setup({ delay: null });
    await renderEvaluator('/avaliador/projetos/40/avaliar');

    await screen.findByRole('button', { name: 'Salvar rascunho' }, { timeout: 5000 });
    await user.type(field(...PITCH), '11');
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    expect(await screen.findByText(/Informe uma nota de 0 a 10/)).toBeInTheDocument();
  });

  it('salva rascunho, revisa e envia a avaliação', { timeout: 15_000 }, async () => {
    const user = userEvent.setup({ delay: null });
    await renderEvaluator('/avaliador/projetos/40/avaliar');

    await screen.findByRole('button', { name: 'Salvar rascunho' }, { timeout: 5000 });
    await user.type(field(...PITCH), '8,5');
    expect(screen.getAllByText('8,5 / 10 pontos').length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    // O rascunho salvo volta do servidor com o decimal do contrato.
    await waitFor(() => expect(field(...PITCH)).toHaveValue('8.5'));

    await user.type(field('Conceito geral do projeto', 'Conceito *'), 'Muito bom');
    await user.type(field('Pontos fortes e sugestões', 'Resposta *'), 'Boa validação.');
    await user.type(screen.getByLabelText('Parecer final *'), 'Projeto bem validado.');
    await user.click(screen.getByRole('button', { name: 'Revisar avaliação' }));

    // Etapa 2: revisão com confirmação obrigatória.
    expect(await screen.findByText('Revisão da avaliação')).toBeInTheDocument();
    expect(screen.getByText('Muito bom')).toBeInTheDocument();
    const send = screen.getByRole('button', { name: 'Confirmar e enviar avaliação' });
    expect(send).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: /Revisei as notas/ }));
    await user.click(send);

    expect(await screen.findByText('Avaliação publicada com sucesso')).toBeInTheDocument();
    const { data } = await http.get('/api/evaluator/finalists/40/final-evaluation');
    expect(data.evaluation).toMatchObject({ status: 'EVALUATED', answers: expect.any(Array) });
  });

  it('"Voltar e corrigir" volta ao formulário com as respostas', async () => {
    const user = userEvent.setup({ delay: null });
    await renderEvaluator('/avaliador/projetos/40/avaliar');

    await screen.findByRole('button', { name: 'Revisar avaliação' }, { timeout: 5000 });
    await user.type(field(...PITCH), '7');
    await user.type(field('Conceito geral do projeto', 'Conceito *'), 'Bom');
    await user.type(field('Pontos fortes e sugestões', 'Resposta *'), 'Ok.');
    await user.type(screen.getByLabelText('Parecer final *'), 'Parecer.');
    await user.click(screen.getByRole('button', { name: 'Revisar avaliação' }));
    await user.click(await screen.findByRole('button', { name: 'Voltar e corrigir' }));

    expect(field(...PITCH)).toHaveValue('7');
  });

  it('avaliação já enviada abre só para leitura', async () => {
    await renderEvaluator('/avaliador/projetos/42/avaliar');

    expect(
      await screen.findByText('Avaliação publicada · Somente leitura', {}, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('9 / 10 pontos').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Revisar avaliação' })).not.toBeInTheDocument();
  });

  it('mostra a mensagem da API quando o envio é recusado', async () => {
    const user = userEvent.setup({ delay: null });
    server.use(
      mswHttp.put(ENDPOINT, () =>
        HttpResponse.json(
          {
            error: {
              code: 'edition_closed',
              message: 'A edição está encerrada e não pode ser alterada.',
              details: null,
            },
          },
          { status: 409 },
        ),
      ),
    );
    await renderEvaluator('/avaliador/projetos/40/avaliar');

    await user.click(await screen.findByRole('button', { name: 'Salvar rascunho' }));
    expect(
      await screen.findByText('A edição está encerrada e não pode ser alterada.'),
    ).toBeInTheDocument();
  });

  it('mostra erro ao carregar o formulário', async () => {
    server.use(mswHttp.get(ENDPOINT, () => HttpResponse.json(null, { status: 500 })));
    await renderEvaluator('/avaliador/projetos/40/avaliar');
    expect(
      await screen.findByText('Não foi possível carregar o formulário de avaliação.'),
    ).toBeInTheDocument();
  });
});
