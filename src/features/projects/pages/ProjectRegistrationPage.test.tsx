import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http as mockHttp, HttpResponse } from 'msw';
import { useState, type ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { buildStudentDashboard } from '@/mocks/fixtures/academic-home';
import { buildProjectTeam, buildSeededProject } from '@/mocks/fixtures/deliverables';
import { server } from '@/mocks/server';
import { http } from '@/shared/lib/http';
import {
  PageHeaderContentContext,
  PageHeaderSetterContext,
  type PageHeaderContent,
} from '@/shared/lib/page-header';
import { formatDateAtTime } from '../lib/deliverables';
import { ProjectRegistrationPage } from './ProjectRegistrationPage';

/** Faz o papel do cabeçalho do layout: mostra título e subtítulo definidos pela página. */
function HeaderProbe({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<PageHeaderContent | null>(null);
  return (
    <PageHeaderSetterContext.Provider value={setContent}>
      <PageHeaderContentContext.Provider value={content}>
        {content && <h1>{content.title}</h1>}
        {content?.subtitle && <p>{content.subtitle}</p>}
        {children}
      </PageHeaderContentContext.Provider>
    </PageHeaderSetterContext.Provider>
  );
}

function renderPage(path = '/academico/projeto/novo') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <HeaderProbe>
          <Routes>
            <Route path="/academico/projeto/novo" element={<ProjectRegistrationPage />} />
            <Route path="/academico/projeto" element={<p>Tela do projeto</p>} />
          </Routes>
        </HeaderProbe>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const signIn = (email: string) =>
  http.post('/api/auth/sessions/password', { email, password: '123456' });

async function findForm() {
  return within(await screen.findByRole('region', { name: 'Dados do projeto' }));
}

/** Preenche os campos seguindo a ordem do contrato (desafio -> dados -> categoria). */
async function fillRequired(user: ReturnType<typeof userEvent.setup>, title = 'AgroConecta') {
  await user.selectOptions(
    screen.getByLabelText('Objetivo de Desenvolvimento Sustentável *'),
    'ODS 11 · Cidades sustentáveis (Agronomia)',
  );
  await user.type(screen.getByLabelText('Título do projeto *'), title);
  await user.type(screen.getByLabelText('Resumo da proposta *'), 'Plataforma para produtores.');
  await user.type(screen.getByLabelText('Objetivo geral'), 'Ampliar o comércio local.');
  await user.selectOptions(
    screen.getByLabelText('Eixo temático *'),
    'Tecnologia e sustentabilidade',
  );
  await user.click(screen.getByRole('checkbox', { name: /Declaro que os integrantes/ }));
}

describe('ProjectRegistrationPage — líder', () => {
  it('mostra o formulário em ordem e desabilita dados/categoria antes do desafio', async () => {
    renderPage();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Cadastrar projeto' }),
    ).toBeInTheDocument();
    const form = await findForm();
    expect(screen.getByText('O projeto da equipe ainda não foi cadastrado')).toBeInTheDocument();

    expect(form.getByLabelText('Objetivo de Desenvolvimento Sustentável *')).toBeEnabled();
    expect(form.getByLabelText('Título do projeto *')).toBeDisabled();
    expect(form.getByLabelText('Resumo da proposta *')).toBeDisabled();
    expect(form.getByLabelText('Eixo temático *')).toBeDisabled();
    // O contrato não tem rascunho do projeto.
    expect(form.queryByRole('button', { name: 'Salvar rascunho' })).not.toBeInTheDocument();
    expect(form.getByRole('button', { name: 'Cadastrar projeto' })).toBeEnabled();

    const team = within(screen.getByRole('region', { name: 'Equipe responsável' }));
    expect(team.getByText('Equipe Aurora')).toBeInTheDocument();
    expect(team.getByText('Não cadastrado')).toBeInTheDocument();
  });

  it('habilita dados após escolher desafio e conta caracteres do título e do resumo', async () => {
    const user = userEvent.setup({ delay: null });
    renderPage();
    await findForm();

    await user.selectOptions(
      screen.getByLabelText('Objetivo de Desenvolvimento Sustentável *'),
      'ODS 11 · Cidades sustentáveis (Agronomia)',
    );
    expect(screen.getByLabelText('Título do projeto *')).toBeEnabled();
    expect(screen.getByLabelText('Eixo temático *')).toBeEnabled();

    expect(screen.getAllByText('0/200')).toHaveLength(3); // título, público e local
    expect(screen.getAllByText('0/1000')).toHaveLength(4);
    await user.type(screen.getByLabelText('Título do projeto *'), 'Agro');
    await user.type(screen.getByLabelText('Resumo da proposta *'), 'Resumo');
    expect(screen.getByText('4/200')).toBeInTheDocument();
    expect(screen.getByText('6/1000')).toBeInTheDocument();
  });

  it('mostra o curso e a descrição completa do desafio escolhido', async () => {
    const user = userEvent.setup({ delay: null });
    renderPage();
    const form = await findForm();
    const select = form.getByLabelText('Objetivo de Desenvolvimento Sustentável *');
    expect(form.queryByText(/Curso do desafio:/)).not.toBeInTheDocument();

    await user.selectOptions(select, 'ODS 11 · Cidades sustentáveis (Agronomia)');

    expect(select).toHaveAccessibleDescription(
      /^Curso do desafio: Agronomia\s+Ampliar o acesso dos pequenos produtores aos consumidores da região\.$/,
    );
  });

  it('valida os obrigatórios antes de cadastrar', async () => {
    const user = userEvent.setup({ delay: null });
    renderPage();
    const form = await findForm();

    await user.click(form.getByRole('button', { name: 'Cadastrar projeto' }));

    expect(
      await form.findByText('Selecione o Objetivo de Desenvolvimento Sustentável.'),
    ).toBeInTheDocument();
    expect(form.getByText('Informe o título do projeto.')).toBeInTheDocument();
    expect(form.getByText('Escreva o resumo da proposta.')).toBeInTheDocument();
    expect(form.getByText('Selecione o eixo temático.')).toBeInTheDocument();
    expect(form.getByText('Confirme a declaração para salvar o projeto.')).toBeInTheDocument();
    expect(form.getByLabelText('Objetivo de Desenvolvimento Sustentável *')).toHaveFocus();
    expect(screen.queryByText('Tela do projeto')).not.toBeInTheDocument();
  });

  it('escolher o desafio já salva o projeto, que volta incompleto ao reabrir', async () => {
    const user = userEvent.setup({ delay: null });
    renderPage();
    const form = await findForm();

    await user.selectOptions(
      form.getByLabelText('Objetivo de Desenvolvimento Sustentável *'),
      'ODS 11 · Cidades sustentáveis (Agronomia)',
    );
    await waitFor(async () => {
      const { data } = await http.get('/api/teams/12/project');
      expect(data).toMatchObject({ challenge: { id: 17 }, title: '' });
    });

    // Reabrindo a tela com o projeto ainda incompleto, continua no cadastro com o desafio.
    cleanup();
    renderPage();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Cadastrar projeto' }),
    ).toBeInTheDocument();
    expect(
      (await findForm()).getByLabelText('Objetivo de Desenvolvimento Sustentável *'),
    ).toHaveDisplayValue('ODS 11 · Cidades sustentáveis (Agronomia)');
  });

  it('cadastra o projeto em 3 passos e leva a equipe para a tela do Projeto', async () => {
    const user = userEvent.setup({ delay: null });
    let sent: unknown;
    server.use(
      // Só observa o corpo: sem resposta, o pedido segue para o mock padrão.
      mockHttp.put('*/api/teams/12/project/details', async ({ request }) => {
        sent = await request.clone().json();
      }),
    );
    renderPage();
    await findForm();

    await fillRequired(user);
    await user.type(screen.getByLabelText('Problema identificado'), 'Poucos canais.');
    expect(screen.getByLabelText('Público beneficiado')).toHaveAttribute('maxlength', '200');
    expect(screen.getByLabelText('Local de aplicação')).toHaveAttribute('maxlength', '200');
    expect(screen.getByLabelText('Docente orientadora (opcional)')).toHaveAttribute(
      'maxlength',
      '150',
    );
    expect(
      screen.getByText(
        'Estas informações aparecem na vitrine pública do projeto. O e-mail da orientação não é divulgado.',
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cadastrar projeto' }));

    expect(await screen.findByText('Tela do projeto')).toBeInTheDocument();
    const { data } = await http.get('/api/teams/12/project');
    expect(data).toMatchObject({
      title: 'AgroConecta',
      challenge: { id: 17, sdg: { number: 11 } },
      category: { id: 1, name: 'Tecnologia e sustentabilidade' },
      objective: 'Ampliar o comércio local.',
      problem: 'Poucos canais.',
      declaration_accepted_at: expect.any(String),
    });
    expect(sent).toMatchObject({
      problem: 'Poucos canais.',
      reference_url: '',
      accept_declaration: true,
    });
  });

  it('editar e salvar sem mexer nos campos descritivos reenvia os 7 salvos', async () => {
    const user = userEvent.setup({ delay: null });
    const details = {
      problem: 'Falta de água.\nEm dois blocos.',
      methodology: 'Protótipo e piloto.',
      target_audience: 'Alunos',
      location: 'Campus sede',
      advisor_name: 'Carla Mendes',
      advisor_email: 'carla@example.com',
      reference_url: 'https://example.com/repo',
    };
    await http.put('/api/teams/12/project/challenge', { challenge_id: 17 });
    await http.put('/api/teams/12/project/details', {
      title: 'AgroConecta',
      summary: 'Resumo',
      accept_declaration: true,
      ...details,
    });
    await http.put('/api/teams/12/project/category', { category_id: 1 });
    let sent: unknown;
    server.use(
      mockHttp.put('*/api/teams/12/project/details', async ({ request }) => {
        sent = await request.clone().json();
      }),
    );
    renderPage('/academico/projeto/novo?editar=1');
    const form = await findForm();

    // Declaração já registrada: a caixa não volta e salvar não pede nada.
    expect(form.queryByRole('checkbox', { name: /Declaro que os integrantes/ })).toBeNull();
    await user.click(form.getByRole('button', { name: 'Salvar alterações' }));

    expect(await screen.findByText('Tela do projeto')).toBeInTheDocument();
    expect(sent).toMatchObject(details);
    expect(sent).not.toHaveProperty('accept_declaration');
  });

  it('projeto já cadastrado sem declaração pede a caixa na edição', async () => {
    const user = userEvent.setup({ delay: null });
    await signIn('lider.projeto@exemplo.com');
    let sent: unknown;
    server.use(
      mockHttp.put('*/api/teams/:teamId/project/details', async ({ request }) => {
        sent = await request.clone().json();
      }),
    );
    renderPage('/academico/projeto/novo?editar=1');
    const form = await findForm();
    const declaration = form.getByRole('checkbox', { name: /Declaro que os integrantes/ });

    await user.click(form.getByRole('button', { name: 'Salvar alterações' }));
    expect(declaration).toHaveAccessibleDescription('Confirme a declaração para salvar o projeto.');
    expect(declaration).toHaveFocus();
    expect(sent).toBeUndefined();

    await user.click(declaration);
    await user.click(form.getByRole('button', { name: 'Salvar alterações' }));

    expect(await screen.findByText('Tela do projeto')).toBeInTheDocument();
    expect(sent).toMatchObject({ accept_declaration: true });
  });

  it('mostra na caixa o erro da API sobre a declaração', async () => {
    const user = userEvent.setup({ delay: null });
    server.use(
      mockHttp.put('*/api/teams/12/project/details', () =>
        HttpResponse.json(
          {
            error: {
              code: 'validation_error',
              message: 'Dados inválidos.',
              details: { accept_declaration: ['Aceite a declaração para salvar.'] },
            },
          },
          { status: 400 },
        ),
      ),
    );
    renderPage();
    await findForm();

    await fillRequired(user);
    await user.click(screen.getByRole('button', { name: 'Cadastrar projeto' }));

    const declaration = screen.getByRole('checkbox', { name: /Declaro que os integrantes/ });
    expect(await screen.findByText('Aceite a declaração para salvar.')).toBeInTheDocument();
    expect(declaration).toHaveAccessibleDescription('Aceite a declaração para salvar.');
    expect(declaration).toHaveFocus();
  });

  it('mostra abaixo do campo o e-mail e o link que a API recusa', async () => {
    const user = userEvent.setup({ delay: null });
    server.use(
      mockHttp.put('*/api/teams/12/project/details', () =>
        HttpResponse.json(
          {
            error: {
              code: 'validation_error',
              message: 'Dados inválidos.',
              details: {
                advisor_email: ['Insira um endereço de email válido.'],
                reference_url: ['Insira uma URL válida.'],
              },
            },
          },
          { status: 400 },
        ),
      ),
    );
    renderPage();
    await findForm();

    await fillRequired(user);
    const email = screen.getByLabelText('E-mail da orientadora');
    const link = screen.getByLabelText('Link de referência (opcional)');
    await user.type(email, 'a@b.c');
    await user.type(link, 'http://intranet');
    await user.click(screen.getByRole('button', { name: 'Cadastrar projeto' }));

    expect(await screen.findByText('Insira um endereço de email válido.')).toBeInTheDocument();
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(email).toHaveAccessibleDescription('Insira um endereço de email válido.');
    expect(email).toHaveFocus();
    expect(link).toHaveAttribute('aria-invalid', 'true');
    expect(link).toHaveAccessibleDescription('Insira uma URL válida.');
    expect(screen.queryByText('Tela do projeto')).not.toBeInTheDocument();
  });

  it('mostra no campo o título já usado na edição', async () => {
    const user = userEvent.setup({ delay: null });
    renderPage();
    await findForm();

    await fillRequired(user, 'Monitoramento inteligente do consumo de água');
    await user.click(screen.getByRole('button', { name: 'Cadastrar projeto' }));

    expect(
      await screen.findByText('Já existe um projeto com este título nesta edição.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Título do projeto *')).toHaveAttribute('aria-invalid', 'true');
  });

  it('bloqueia o cadastro depois do prazo da formação', async () => {
    server.use(
      mockHttp.get('*/api/me/dashboard', () => {
        const dashboard = buildStudentDashboard();
        return HttpResponse.json({
          ...dashboard,
          stages: dashboard.stages.map((item) =>
            item.stage.kind === 'FORMATION'
              ? { ...item, stage: { ...item.stage, phase_status: 'FINISHED' } }
              : item,
          ),
        });
      }),
    );
    renderPage();
    const form = await findForm();

    expect(screen.getByText('O prazo de cadastro do projeto terminou')).toBeInTheDocument();
    expect(form.getByLabelText('Título do projeto *')).toBeDisabled();
    expect(form.getByRole('button', { name: 'Cadastrar projeto' })).toBeDisabled();
  });

  it('com o projeto já completo, vai direto para a tela do Projeto', async () => {
    await http.put('/api/teams/12/project/challenge', { challenge_id: 17 });
    await http.put('/api/teams/12/project/details', {
      title: 'AgroConecta',
      summary: 'Resumo',
      objective: 'Objetivo',
      accept_declaration: true,
    });
    await http.put('/api/teams/12/project/category', { category_id: 1 });
    renderPage();
    expect(await screen.findByText('Tela do projeto')).toBeInTheDocument();
  });
});

describe('ProjectRegistrationPage — depois da formação', () => {
  const UNTIL = '2099-05-20T15:30:00Z';

  /** Líder da equipe com projeto cadastrado, com a formação encerrada. */
  async function setup({
    until = UNTIL,
    extendedUntil = null,
  }: { until?: string | null; extendedUntil?: string | null } = {}) {
    await signIn('lider.projeto@exemplo.com');
    const calls: string[] = [];
    server.use(
      mockHttp.get('*/api/me/dashboard', () => {
        const dashboard = buildStudentDashboard();
        return HttpResponse.json({
          ...dashboard,
          team: { ...buildProjectTeam(), formation_extended_until: extendedUntil },
          stages: dashboard.stages.map((item) =>
            item.stage.kind === 'FORMATION'
              ? { ...item, stage: { ...item.stage, phase_status: 'FINISHED' } }
              : item,
          ),
        });
      }),
      mockHttp.get('*/api/teams/:teamId/project', () =>
        HttpResponse.json({ ...buildSeededProject(), details_editable_until: until }),
      ),
      // Só observa: sem resposta, o pedido segue para o mock padrão.
      mockHttp.put('*/api/teams/:teamId/project/:step', ({ params }) => {
        calls.push(String(params.step));
      }),
    );
    renderPage('/academico/projeto/novo?editar=1');
    return { calls, form: await findForm(), user: userEvent.setup({ delay: null }) };
  }

  const declaration = /Declaro que os integrantes/;

  it('libera só os textos até o prazo e salva apenas os dados', async () => {
    const { calls, form, user } = await setup();

    expect(
      screen.getByText(`Os textos podem ser editados até ${formatDateAtTime(UNTIL)}.`),
    ).toBeInTheDocument();
    expect(form.getByLabelText('Objetivo de Desenvolvimento Sustentável *')).toBeDisabled();
    expect(form.getByLabelText('Eixo temático *')).toBeDisabled();
    expect(form.getByLabelText('Eixo temático *')).toHaveDisplayValue(
      'Tecnologia e sustentabilidade',
    );
    expect(form.getByLabelText('Título do projeto *')).toBeEnabled();

    await user.click(form.getByRole('checkbox', { name: declaration }));
    await user.click(form.getByRole('button', { name: 'Salvar alterações' }));

    expect(await screen.findByText('Tela do projeto')).toBeInTheDocument();
    expect(calls).toEqual(['details']);
  });

  it('mostra o prazo no horário de Brasília', async () => {
    await setup({ until: '2099-05-20T02:30:00Z' });

    expect(
      screen.getByText('Os textos podem ser editados até 19/05/2099, às 23:30.'),
    ).toBeInTheDocument();
  });

  it('se a API recusar o eixo por prazo, o campo volta ao valor salvo', async () => {
    const { form, user } = await setup({ extendedUntil: '2099-01-10T15:00:00Z' });
    server.use(
      mockHttp.put('*/api/teams/:teamId/project/category', () =>
        HttpResponse.json(
          { error: { code: 'formation_closed', message: 'x', details: null } },
          { status: 409 },
        ),
      ),
    );

    const axis = form.getByLabelText('Eixo temático *');
    await user.selectOptions(axis, 'Inovação social');
    await user.click(form.getByRole('checkbox', { name: declaration }));
    await user.click(form.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => expect(axis).toBeDisabled());
    expect(axis).toHaveDisplayValue('Tecnologia e sustentabilidade');
  });

  it('sem prazo de edição, trava tudo', async () => {
    const { form } = await setup({ until: null });

    expect(screen.getByText('O prazo para editar o projeto terminou.')).toBeInTheDocument();
    expect(form.getByLabelText('Título do projeto *')).toBeDisabled();
    expect(form.getByLabelText('Eixo temático *')).toBeDisabled();
    expect(form.getByRole('button', { name: 'Salvar alterações' })).toBeDisabled();
  });

  it.each([
    ['project_editing_closed', 'O prazo para editar o projeto terminou.'],
    ['team_disqualified', 'A equipe está desclassificada e não pode alterar o projeto.'],
  ])('na recusa %s avisa e preserva o texto digitado', async (code, message) => {
    const { form, user } = await setup();
    server.use(
      mockHttp.put('*/api/teams/:teamId/project/details', () =>
        HttpResponse.json({ error: { code, message: 'x', details: null } }, { status: 409 }),
      ),
    );

    const title = form.getByLabelText('Título do projeto *');
    await user.clear(title);
    await user.type(title, 'Novo título');
    await user.click(form.getByRole('checkbox', { name: declaration }));
    await user.click(form.getByRole('button', { name: 'Salvar alterações' }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(title).toHaveValue('Novo título');
    expect(form.getByRole('button', { name: 'Salvar alterações' })).toBeDisabled();
  });

  it('com o prazo extra da equipe, desafio e eixo continuam liberados', async () => {
    const { calls, form, user } = await setup({ extendedUntil: '2099-01-10T15:00:00Z' });

    expect(screen.queryByText('O prazo de cadastro do projeto terminou')).not.toBeInTheDocument();
    expect(screen.getByText(/podem ser feitas até 10\/01\/2099\./)).toBeInTheDocument();
    expect(form.getByLabelText('Objetivo de Desenvolvimento Sustentável *')).toBeEnabled();
    await user.selectOptions(form.getByLabelText('Eixo temático *'), 'Inovação social');
    await user.click(form.getByRole('checkbox', { name: declaration }));
    await user.click(form.getByRole('button', { name: 'Salvar alterações' }));

    expect(await screen.findByText('Tela do projeto')).toBeInTheDocument();
    expect(calls).toEqual(['details', 'category']);
  });

  it('na edição, o cartão da equipe mostra o projeto como cadastrado', async () => {
    await setup();

    const card = within(screen.getByRole('region', { name: 'Equipe responsável' }));
    expect(card.getByText('Cadastrado')).toBeInTheDocument();
    expect(card.queryByText('Não cadastrado')).not.toBeInTheDocument();
  });
});

describe('ProjectRegistrationPage — demais perfis', () => {
  it('participante vê acesso restrito, sem formulário', async () => {
    await signIn('participante@exemplo.com');
    renderPage();

    expect(await screen.findByText('Acesso restrito à liderança da equipe')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Dados do projeto' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cadastrar projeto' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver minha equipe' })).toHaveAttribute(
      'href',
      '/academico/equipe',
    );
  });

  it('a API recusa o cadastro de quem não é líder', async () => {
    await signIn('participante@exemplo.com');
    await expect(
      http.put('/api/teams/12/project/challenge', { challenge_id: 17 }),
    ).rejects.toMatchObject({ response: { status: 403 } });
  });

  it('aluno sem equipe é levado a encontrar uma equipe', async () => {
    await signIn('sem-equipe@exemplo.com');
    renderPage();

    expect(await screen.findByText('Você ainda não participa de uma equipe')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Encontrar equipe' })).toBeInTheDocument();
  });
});
