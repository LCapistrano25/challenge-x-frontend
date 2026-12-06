import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { http as mswHttp, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { routes } from '@/app/router/routes';
import { AuthProvider, simulateMicrosoftLogin } from '@/features/auth';
import { server } from '@/mocks/server';
import { http } from '@/shared/lib/http';

async function renderTeacher(path: string) {
  await simulateMicrosoftLogin('professor@exemplo.com');
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return router;
}

const CRITERIA = [
  'Definição do problema',
  'Objetivos e justificativa',
  'Planejamento e cronograma',
  'Organização do material',
];
const score = (name: string) => screen.getByRole('textbox', { name: `Nota: ${name}` });

/** Publicar é definitivo: clica e confirma no diálogo. */
async function publish() {
  fireEvent.click(screen.getByRole('button', { name: 'Publicar avaliação' }));
  const dialog = await screen.findByRole('dialog', { name: 'Publicar a avaliação?' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Publicar' }));
}

function fillScores(values: string[]) {
  CRITERIA.forEach((name, index) => {
    fireEvent.change(score(name), { target: { value: values[index] } });
  });
}

describe('Avaliação da entrega: preencher e publicar', () => {
  it('mostra o contexto, o material enviado e a rubrica vazia', async () => {
    await renderTeacher('/professor/projetos/41/etapas/22');

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Portal de Extensão' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Acompanhamento do curso / Portal de Extensão / Proposta de solução'),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Proposta de solução • .*Nota máxima: 10,0$/)).toBeInTheDocument();
    expect(screen.getByText('Pendente de Avaliação')).toBeInTheDocument();

    // Material da versão mais recente, de GET /api/projects/{id}/deliverables.
    expect(await screen.findByText(/^Versão 2, enviada por João Silva em /)).toBeInTheDocument();
    expect(screen.getByText('proposta_agroconecta_v2.pdf')).toBeInTheDocument();
    expect(screen.getByText('Documento da proposta • 1,8 MB')).toBeInTheDocument();
    expect(screen.getByText('A equipe não enviou mensagem.')).toBeInTheDocument();

    expect(screen.getByText('Rascunho')).toBeInTheDocument();
    CRITERIA.forEach((name) => expect(score(name)).toHaveValue(''));
    expect(screen.getByText('0,0 / 10,0')).toBeInTheDocument();
  });

  it('mostra o conteúdo do Canvas enviado pela equipe', async () => {
    server.use(
      mswHttp.get('*/api/projects/41/deliverables', () =>
        HttpResponse.json([
          {
            stage: { id: 22, name: 'Proposta de solução', ends_at: '2030-04-20T23:59:00Z' },
            fields: [{ id: 5, label: '' }],
            status: 'SUBMITTED',
            official_version_id: 1,
            versions: [
              {
                id: 1,
                number: 1,
                submitted_by: { user_id: 1, name: 'João Silva' },
                submitted_at: '2030-04-10T12:00:00Z',
                notes: null,
                items: [
                  {
                    id: 9,
                    field_id: 5,
                    type: 'CANVAS',
                    content: { value_propositions: 'Regularizar terrenos.' },
                  },
                ],
              },
            ],
          },
        ]),
      ),
    );
    await renderTeacher('/professor/projetos/41/etapas/22');

    const canvas = await screen.findByRole('region', { name: 'Business Model Canvas' });
    expect(within(canvas).getByText('Regularizar terrenos.')).toBeInTheDocument();
  });

  it('o total acompanha a digitação', async () => {
    await renderTeacher('/professor/projetos/41/etapas/22');
    await screen.findByText('Rascunho');

    fillScores(['1,5', '2,5', '2', '2']);

    expect(screen.getByText('8,0 / 10,0')).toBeInTheDocument();
  });

  it('não publica com nota vazia ou acima do máximo', async () => {
    const onPublish = vi.fn();
    server.use(
      mswHttp.put('*/api/projects/:projectId/stages/:stageId/evaluation', () => {
        onPublish();
        return HttpResponse.json({});
      }),
    );
    await renderTeacher('/professor/projetos/41/etapas/22');
    await screen.findByText('Rascunho');

    fireEvent.click(screen.getByRole('button', { name: 'Publicar avaliação' }));
    expect(await screen.findAllByText('Informe a nota.')).toHaveLength(4);

    fillScores(['3,5', '2', '2', 'x']);
    fireEvent.click(screen.getByRole('button', { name: 'Publicar avaliação' }));
    expect(await screen.findByText('A nota máxima é 2,0.')).toBeInTheDocument();
    expect(screen.getByText('Use um número, ex.: 1,5.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onPublish).not.toHaveBeenCalled();
  });

  it('pede confirmação antes de publicar e cancelar não envia nada', async () => {
    const onPublish = vi.fn();
    server.use(
      mswHttp.put('*/api/projects/:projectId/stages/:stageId/evaluation', () => {
        onPublish();
        return HttpResponse.json({});
      }),
    );
    await renderTeacher('/professor/projetos/41/etapas/22');
    await screen.findByText('Rascunho');
    fillScores(['1,5', '2,5', '2', '2']);

    fireEvent.click(screen.getByRole('button', { name: 'Publicar avaliação' }));
    const dialog = await screen.findByRole('dialog', { name: 'Publicar a avaliação?' });
    expect(dialog).toHaveTextContent('não pode mais ser alterada');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(onPublish).not.toHaveBeenCalled();
    expect(score('Definição do problema')).toHaveValue('1,5');
  });

  it('explica a recusa quando a equipe não está mais ativa', async () => {
    server.use(
      mswHttp.put('*/api/projects/:projectId/stages/:stageId/evaluation', () =>
        HttpResponse.json(
          {
            error: {
              code: 'validation_error',
              message: 'Dados inválidos.',
              details: { team: ['Equipe inativa.'] },
            },
          },
          { status: 400 },
        ),
      ),
    );
    await renderTeacher('/professor/projetos/41/etapas/22');
    await screen.findByText('Rascunho');

    fillScores(['1,5', '2,5', '2', '2']);
    await publish();

    expect(
      await screen.findByText('A equipe está desclassificada ou desfeita e não pode ser avaliada.'),
    ).toBeInTheDocument();
  });

  it('publica, confirma e passa a mostrar a entrega como avaliada no painel', async () => {
    let body: unknown;
    server.use(
      mswHttp.put('*/api/projects/:projectId/stages/:stageId/evaluation', async ({ request }) => {
        body = await request.clone().json();
        return undefined; // segue para o handler padrão
      }),
    );
    const router = await renderTeacher('/professor/projetos/41/etapas/22');
    await screen.findByText('Rascunho');

    fillScores(['1,5', '2,5', '2', '2']);
    fireEvent.change(screen.getByLabelText('Feedback textual à equipe'), {
      target: { value: 'Bom trabalho.' },
    });
    await publish();

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Avaliação publicada com sucesso' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'A nota e o feedback foram registrados e entram na nota da equipe nesta etapa.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('8,0 / 10,0')).toBeInTheDocument();
    expect(screen.getByText('Enviado para a equipe')).toBeInTheDocument();
    expect(body).toEqual({
      status: 'FINALIZED',
      comment: 'Bom trabalho.',
      items: [
        { stage_criterion_id: 51, points: '1.5' },
        { stage_criterion_id: 52, points: '2.5' },
        { stage_criterion_id: 53, points: '2' },
        { stage_criterion_id: 54, points: '2' },
      ],
    });

    fireEvent.click(screen.getByRole('link', { name: 'Voltar ao painel' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/professor'));
    expect(await screen.findByText('3 de 6 entregas avaliadas')).toBeInTheDocument();
  });

  it('"Ver detalhes da entrega" abre a avaliação somente leitura', async () => {
    await renderTeacher('/professor/projetos/41/etapas/22');
    await screen.findByText('Rascunho');
    fillScores(['1,5', '2,5', '2', '2']);
    await publish();

    fireEvent.click(await screen.findByRole('button', { name: 'Ver detalhes da entrega' }));

    expect(await screen.findByText('Concluído')).toBeInTheDocument();
    expect(score('Definição do problema')).toHaveAttribute('readonly');
    expect(score('Definição do problema')).toHaveValue('1,5');
    expect(screen.queryByRole('button', { name: 'Publicar avaliação' })).not.toBeInTheDocument();
  });

  it('mostra a mensagem da API quando a publicação falha e mantém o formulário', async () => {
    server.use(
      mswHttp.put('*/api/projects/:projectId/stages/:stageId/evaluation', () =>
        HttpResponse.json(
          { error: { code: 'validation_error', message: 'Prazo encerrado.', details: null } },
          { status: 400 },
        ),
      ),
    );
    await renderTeacher('/professor/projetos/41/etapas/22');
    await screen.findByText('Rascunho');
    fillScores(['1', '1', '1', '1']);

    await publish();

    expect(await screen.findByText('Prazo encerrado.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publicar avaliação' })).toBeEnabled();
    expect(score('Definição do problema')).toHaveValue('1');
  });
});

describe('Avaliação da entrega: professor não sorteado', () => {
  const refused = () =>
    HttpResponse.json(
      {
        error: { code: 'teacher_not_assigned', message: 'Projeto não atribuído.', details: null },
      },
      { status: 403 },
    );

  it('mostra que o projeto não está atribuído ao abrir a entrega', async () => {
    server.use(mswHttp.get('*/api/projects/:projectId/stages/:stageId/evaluation', refused));
    await renderTeacher('/professor/projetos/41/etapas/22');

    expect(await screen.findByText('Este projeto não está atribuído a você.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voltar ao painel' })).toBeInTheDocument();
  });

  it('mostra a mesma mensagem quando o salvamento é recusado', async () => {
    server.use(mswHttp.put('*/api/projects/:projectId/stages/:stageId/evaluation', refused));
    await renderTeacher('/professor/projetos/41/etapas/22');
    await screen.findByText('Rascunho');
    fillScores(['1', '1', '1', '1']);

    await publish();

    expect(await screen.findByText('Este projeto não está atribuído a você.')).toBeInTheDocument();
  });
});

describe('Avaliação da entrega: professor fora do curso', () => {
  it('teacher_not_in_course segue como "Entrega não encontrada", sem a mensagem do sorteio', async () => {
    server.use(
      mswHttp.get('*/api/projects/:projectId/stages/:stageId/evaluation', () =>
        HttpResponse.json(
          { error: { code: 'teacher_not_in_course', message: 'Sem vínculo.', details: null } },
          { status: 403 },
        ),
      ),
    );
    await renderTeacher('/professor/projetos/41/etapas/22');

    expect(await screen.findByText('Entrega não encontrada')).toBeInTheDocument();
    expect(screen.queryByText('Este projeto não está atribuído a você.')).not.toBeInTheDocument();
  });
});

describe('Avaliação da entrega: consulta', () => {
  it('entrega já avaliada abre somente leitura, com notas e feedback', async () => {
    await renderTeacher('/professor/projetos/45/etapas/22');

    expect(await screen.findByText('Concluído')).toBeInTheDocument();
    expect(screen.getByText('Avaliado')).toBeInTheDocument();
    CRITERIA.forEach((name) => expect(score(name)).toHaveAttribute('readonly'));
    expect(score('Definição do problema')).toHaveValue('1,5');
    expect(screen.getByText('8,0 / 10,0')).toBeInTheDocument();
    expect(screen.getByText(/A proposta está bem estruturada/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publicar avaliação' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voltar ao painel' })).toHaveAttribute(
      'href',
      '/professor',
    );
  });

  it('rascunho salvo volta preenchido e editável', async () => {
    await renderTeacher('/professor/projetos/43/etapas/22');

    expect(await screen.findByText('Rascunho')).toBeInTheDocument();
    expect(score('Definição do problema')).toHaveValue('1,5');
    expect(score('Objetivos e justificativa')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Publicar avaliação' })).toBeInTheDocument();
  });

  it('entrega inexistente mostra "não encontrada" com volta ao painel', async () => {
    await renderTeacher('/professor/projetos/999/etapas/22');

    expect(await screen.findByText('Entrega não encontrada')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voltar ao painel' })).toBeInTheDocument();
  });

  it('só professor acessa a API da entrega', async () => {
    await simulateMicrosoftLogin('academico@exemplo.com');

    await expect(http.get('/api/projects/41/stages/22/evaluation')).rejects.toMatchObject({
      response: { status: 403 },
    });
  });
});

describe('Avaliação da entrega: navegação a partir do painel', () => {
  it('"Avaliar entrega" abre a rubrica da entrega escolhida', async () => {
    const router = await renderTeacher('/professor');

    const project = await screen.findByRole('article', { name: 'Biblioteca Conectada' });
    fireEvent.click(within(project).getByRole('link', { name: /^Avaliar entrega/ }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/professor/projetos/42/etapas/22'),
    );
    // O painel também tem um h2 com o nome do projeto: espera a rubrica abrir antes.
    await screen.findByRole('heading', { name: 'Avaliação da Entrega' });
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Biblioteca Conectada' }),
    ).toBeInTheDocument();
  });
});

describe('Avaliação da entrega: rascunho e recusas', () => {
  it('salva rascunho com o que já foi preenchido', async () => {
    let body: unknown;
    server.use(
      mswHttp.put('*/api/projects/41/stages/22/evaluation', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({});
      }),
    );
    await renderTeacher('/professor/projetos/41/etapas/22');
    await screen.findByText('Rascunho');
    fireEvent.change(score(CRITERIA[0]!), { target: { value: '1,5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));

    await waitFor(() => expect(body).toMatchObject({ status: 'DRAFT' }));
    expect((body as { items: unknown[] }).items).toHaveLength(1);
  });

  it('mostra o motivo quando o prazo da equipe ainda está aberto', async () => {
    server.use(
      mswHttp.put('*/api/projects/41/stages/22/evaluation', () =>
        HttpResponse.json(
          {
            error: {
              code: 'validation_error',
              message: 'Dados inválidos.',
              details: { stage: ['O prazo de entrega da equipe ainda está aberto.'] },
            },
          },
          { status: 400 },
        ),
      ),
    );
    await renderTeacher('/professor/projetos/41/etapas/22');
    await screen.findByText('Rascunho');
    fillScores(['1', '1', '1', '1']);
    await publish();

    expect(
      await screen.findByText('O prazo de entrega da equipe ainda está aberto.'),
    ).toBeInTheDocument();
  });
});

describe('Avaliação da entrega: histórico do projeto', () => {
  it('mostra o histórico de alterações do projeto', async () => {
    await renderTeacher('/professor/projetos/41/etapas/22');

    expect(
      await screen.findByRole('region', { name: 'Histórico de alterações' }),
    ).toBeInTheDocument();
  });
});
