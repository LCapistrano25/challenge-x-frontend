import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { server } from '@/mocks/server';
import { buildStudentDashboard } from '@/mocks/fixtures/academic-home';
import { useState, type ReactNode } from 'react';
import {
  PageHeaderContentContext,
  PageHeaderSetterContext,
  type PageHeaderContent,
} from '@/shared/lib/page-header';
import { FindTeamPage } from './FindTeamPage';

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: '5', name: 'João Silva', email: 'j@x.com', role: 'STUDENT' } }),
}));

/** Faz o papel do cabeçalho do layout: mostra o título que a página definiu. */
function HeaderProbe({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<PageHeaderContent | null>(null);
  return (
    <PageHeaderSetterContext.Provider value={setContent}>
      <PageHeaderContentContext.Provider value={content}>
        {content && <h1>{content.title}</h1>}
        {children}
      </PageHeaderContentContext.Provider>
    </PageHeaderSetterContext.Provider>
  );
}

/** Painel do aluno sem equipe (o fixture padrão já tem equipe). */
const withoutTeam = (overrides: Record<string, unknown> = {}) =>
  http.get('*/api/me/dashboard', () =>
    HttpResponse.json({ ...buildStudentDashboard(), team: null, ...overrides }),
  );

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/academico/equipe/buscar']}>
        <HeaderProbe>
          <Routes>
            <Route path="/academico/equipe/buscar" element={<FindTeamPage />} />
            <Route path="/academico/equipe" element={<p>Página da minha equipe</p>} />
          </Routes>
        </HeaderProbe>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const teamCard = async (name: string) => within(await screen.findByRole('listitem', { name }));

/** Linha "rótulo: cursos": o texto inteiro do valor e quantos ícones de curso ele tem. */
function courseLine(card: ReturnType<typeof within>, label: string) {
  const value = card.getByText(label).nextElementSibling;
  return [value?.textContent, value?.querySelectorAll('[data-course-icon]').length];
}

/** "Liderança · <curso>": o texto inteiro e quantos ícones de curso ele tem. */
function leadershipLine(card: ReturnType<typeof within>) {
  const line = card.getByText(/^Liderança/);
  return [line.textContent, line.querySelectorAll('[data-course-icon]').length];
}

describe('FindTeamPage', () => {
  beforeEach(() => server.use(withoutTeam()));

  it('não oferece filtro por área de interesse (fora do contrato)', async () => {
    renderPage();

    expect(await screen.findByLabelText('Buscar equipe')).toBeInTheDocument();
    expect(screen.queryByLabelText('Área de interesse')).not.toBeInTheDocument();
  });

  it('mostra orientação, formulários e equipes com vagas como no Figma', async () => {
    renderPage();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Encontre sua equipe' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/Você ainda está sem equipe · Formação até/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Restam 5 dias\./)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Criar uma equipe' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Já tem um código?' })).toBeInTheDocument();

    expect(await screen.findByText('3 equipes encontradas · Todas com vagas')).toBeInTheDocument();
    const raizes = await teamCard('Raízes do Futuro');
    expect(raizes.getByText('4 de 6 integrantes · 2 vagas')).toBeInTheDocument();
    expect(raizes.getByText('Marina Rocha')).toBeInTheDocument();
    expect(leadershipLine(raizes)).toEqual(['Liderança · Agronomia', 1]);
    expect(raizes.getByRole('button', { name: /Solicitar entrada/ })).toBeEnabled();

    // Solicitação pendente fica indicada.
    const ecolab = await teamCard('EcoLab');
    expect(await ecolab.findByRole('button', { name: /Solicitação enviada/ })).toBeInTheDocument();
    expect(ecolab.getByText(/Aguardando aprovação desde/)).toBeInTheDocument();
  });

  it('mostra os cursos da equipe e os procurados, cada um com o ícone', async () => {
    renderPage();

    const raizes = await teamCard('Raízes do Futuro');
    expect(courseLine(raizes, 'Cursos na equipe')).toEqual([
      'Agronomia · Engenharia de Software',
      2,
    ]);
    expect(courseLine(raizes, 'Procurando')).toEqual(['Arquitetura · Sistemas de Informação', 2]);
  });

  it('não mostra "Procurando" quando a equipe não procura curso nenhum', async () => {
    renderPage();

    const cidade = await teamCard('Cidade em Rede');
    expect(cidade.getByText('Cursos na equipe')).toBeInTheDocument();
    expect(cidade.queryByText('Procurando')).not.toBeInTheDocument();
  });

  it('equipe sem liderança mostra só "Liderança", sem ícone', async () => {
    server.use(
      http.get('*/api/teams', () =>
        HttpResponse.json({
          count: 1,
          next: null,
          previous: null,
          results: [
            {
              id: 30,
              name: 'Sem Líder',
              code: 'DX27-SL30',
              member_count: 3,
              available_slots: 3,
              courses: [],
              wanted_courses: [],
              leader: null,
              project: null,
            },
          ],
        }),
      ),
    );
    renderPage();

    expect(leadershipLine(await teamCard('Sem Líder'))).toEqual(['Liderança', 0]);
  });

  it('curso sem ícone próprio e com acento ganha monograma; sem cursos, nenhuma linha', async () => {
    const team = {
      member_count: 3,
      available_slots: 3,
      courses: [] as { id: number; name: string }[],
      wanted_courses: [] as { id: number; name: string }[],
      project: null,
    };
    const optica = { id: 90, name: 'Óptica Avançada' };
    server.use(
      http.get('*/api/teams', () =>
        HttpResponse.json({
          count: 2,
          next: null,
          previous: null,
          results: [
            { ...team, id: 31, name: 'Sem Cursos', code: 'DX27-SC31', leader: null },
            {
              ...team,
              id: 32,
              name: 'Só Procura',
              code: 'DX27-SP32',
              leader: { name: 'Ana', course: optica },
              wanted_courses: [optica],
            },
          ],
        }),
      ),
    );
    renderPage();

    const vazia = await teamCard('Sem Cursos');
    expect(vazia.queryByText('Cursos na equipe')).not.toBeInTheDocument();
    expect(vazia.queryByText('Procurando')).not.toBeInTheDocument();

    const procura = await teamCard('Só Procura');
    expect(procura.queryByText('Cursos na equipe')).not.toBeInTheDocument();
    // O textContent inclui as iniciais desenhadas no SVG (aria-hidden).
    expect(courseLine(procura, 'Procurando')).toEqual(['ÓAÓptica Avançada', 1]);
    expect(leadershipLine(procura)).toEqual(['Liderança · ÓAÓptica Avançada', 1]);
  });

  it('a busca por nome e por curso continua filtrando os cartões', async () => {
    const user = userEvent.setup();
    renderPage();
    await teamCard('Cidade em Rede');
    const search = screen.getByLabelText('Buscar equipe');
    const card = (name: string) => screen.queryByRole('listitem', { name });

    await user.type(search, 'raizes');
    await waitFor(() => expect(card('Cidade em Rede')).not.toBeInTheDocument());
    expect(await teamCard('Raízes do Futuro')).toBeDefined();

    await user.clear(search);
    await teamCard('Cidade em Rede');
    await user.type(search, 'Agronomia');
    await waitFor(() => expect(card('Cidade em Rede')).not.toBeInTheDocument());
    const raizes = await teamCard('Raízes do Futuro');
    expect(courseLine(raizes, 'Cursos na equipe')[0]).toContain('Agronomia');
  });

  it('"Ver projeto" abre o resumo; sem desafio, avisa', async () => {
    const user = userEvent.setup();
    renderPage();

    const raizes = await teamCard('Raízes do Futuro');
    await user.click(raizes.getByRole('button', { name: 'Ver projeto' }));
    let dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText('Monitoramento inteligente do consumo de água')).toBeInTheDocument();
    expect(dialog.getByText('ODS 6 · Água potável e saneamento')).toBeInTheDocument();
    expect(dialog.getByText('Protótipos e Artefatos')).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Fechar' }));

    const cidade = await teamCard('Cidade em Rede');
    await user.click(cidade.getByRole('button', { name: 'Ver projeto' }));
    dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText('A equipe ainda não escolheu um desafio.')).toBeInTheDocument();
  });

  it('valida o formulário de criação', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Criar equipe' }));
    expect(await screen.findByText('Informe o nome da equipe.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Buscar colegas' })).toHaveAccessibleDescription(
      /Convide ao menos \d+ estudantes? para criar a equipe\./,
    );

    await user.type(screen.getByLabelText('Nome da equipe *'), 'AB');
    await user.click(screen.getByRole('button', { name: 'Criar equipe' }));
    expect(await screen.findByText(/entre 3 e 60 caracteres/)).toBeInTheDocument();
  });

  /** Escolhe os colegas no popup "Buscar colegas" e o fecha. */
  async function invite(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
    await user.click(await screen.findByRole('button', { name: 'Buscar colegas' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Buscar colegas' }));
    await user.type(dialog.getByLabelText('Nome do colega'), 'Mari');
    for (const name of names) {
      await user.click(await dialog.findByRole('button', { name: `Adicionar ${name}` }));
    }
    await user.click(dialog.getByRole('button', { name: 'Concluir' }));
  }

  const invited = () => within(screen.getByRole('list', { name: 'Colegas convidados' }));

  it('não tem mais o campo de convites por e-mail', async () => {
    renderPage();

    expect(await screen.findByRole('button', { name: 'Buscar colegas' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/e-mail/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Nome do colega')).not.toBeInTheDocument();
  });

  it('adiciona colegas pelo popup e envia só student_id', async () => {
    let body: unknown;
    server.use(
      http.post('*/api/teams', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ id: 99, name: 'Nova Equipe' }, { status: 201 });
      }),
    );
    const user = userEvent.setup();
    renderPage();

    await user.type(await screen.findByLabelText('Nome da equipe *'), 'Nova Equipe');
    await invite(user, 'Maria Souza', 'Mariana Lima');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Buscar colegas' })).toHaveFocus(),
    );
    expect(invited().getByText('Maria Souza')).toBeInTheDocument();
    expect(screen.getByText('2 de 5')).toBeInTheDocument();

    // Reabrir mantém os escolhidos, marcados como "Na lista".
    await user.click(screen.getByRole('button', { name: 'Buscar colegas' }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText('2 de 5 escolhidos')).toBeInTheDocument();
    await user.type(dialog.getByLabelText('Nome do colega'), 'Mari');
    expect(await dialog.findAllByText('Na lista')).toHaveLength(2);
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('button', { name: 'Criar equipe' }));
    expect(await screen.findByText('Página da minha equipe')).toBeInTheDocument();
    expect(body).toEqual({
      name: 'Nova Equipe',
      invitations: [{ student_id: 42 }, { student_id: 43 }],
    });
  });

  it('remove um colega escolhido', async () => {
    const user = userEvent.setup();
    renderPage();
    await invite(user, 'Maria Souza', 'Mariana Lima');

    await user.click(screen.getByRole('button', { name: 'Remover Maria Souza' }));

    expect(invited().queryByText('Maria Souza')).not.toBeInTheDocument();
    expect(invited().getByText('Mariana Lima')).toBeInTheDocument();
    expect(screen.getByText('1 de 5')).toBeInTheDocument();
  });

  it('no máximo de convites, desabilita os demais "Adicionar" e avisa', async () => {
    server.use(withoutTeam({ min_members: 2, max_members: 2 }));
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Convide de 1 a 1 colegas.');

    await user.click(screen.getByRole('button', { name: 'Buscar colegas' }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.type(dialog.getByLabelText('Nome do colega'), 'Mari');
    await user.click(await dialog.findByRole('button', { name: 'Adicionar Maria Souza' }));

    expect(dialog.getByRole('button', { name: 'Adicionar Mariana Lima' })).toBeDisabled();
    expect(dialog.getByText(/máximo de colegas/)).toBeInTheDocument();
  });

  it('na busca, avisa erro, nenhum resultado e que há mais resultados', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Buscar colegas' }));
    const dialog = within(await screen.findByRole('dialog'));
    const field = dialog.getByLabelText('Nome do colega');

    await user.type(field, 'zzz');
    expect(await dialog.findByText('Nenhum colega disponível com esse nome.')).toBeInTheDocument();

    server.use(
      http.get('*/api/me/invitable-students', () =>
        HttpResponse.json({ count: 30, next: 'x', previous: null, results: [] }),
      ),
    );
    await user.clear(field);
    await user.type(field, 'abc');
    expect(
      await dialog.findByText('Há mais resultados: digite mais letras do nome.'),
    ).toBeInTheDocument();

    server.use(
      http.get('*/api/me/invitable-students', () => new HttpResponse(null, { status: 500 })),
    );
    await user.clear(field);
    await user.type(field, 'def');
    expect(await dialog.findByRole('alert')).toHaveTextContent('Não foi possível buscar colegas.');
  });

  it('mostra junto de "Buscar colegas" a falta de convites apontada pela API', async () => {
    server.use(
      http.post('*/api/teams', () =>
        HttpResponse.json(
          { error: { code: 'team_invitations_required', message: 'Convide mais alunos.' } },
          { status: 400 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderPage();
    await user.type(await screen.findByLabelText('Nome da equipe *'), 'Nova Equipe');
    await invite(user, 'Maria Souza', 'Mariana Lima');
    await user.click(screen.getByRole('button', { name: 'Criar equipe' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Convide mais alunos.');
    expect(screen.getByRole('button', { name: 'Buscar colegas' })).toHaveAccessibleDescription(
      'Convide mais alunos.',
    );
  });

  it('mostra o erro de nome repetido no campo', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(await screen.findByLabelText('Nome da equipe *'), 'EcoLab');
    await invite(user, 'Maria Souza', 'Mariana Lima');
    await user.click(screen.getByRole('button', { name: 'Criar equipe' }));

    expect(
      await screen.findByText('Já existe uma equipe com este nome nesta edição.'),
    ).toBeInTheDocument();
  });

  it('solicita entrada e mostra a solicitação enviada', async () => {
    const user = userEvent.setup();
    renderPage();

    const raizes = await teamCard('Raízes do Futuro');
    await user.click(raizes.getByRole('button', { name: /Solicitar entrada/ }));
    // A janela aceita um recado opcional para a liderança (#399).
    const dialog = await screen.findByRole('dialog');
    await user.type(
      within(dialog).getByLabelText('Recado para a liderança (opcional)'),
      'Sou de Direito.',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Enviar solicitação' }));
    // A solicitação aguarda a liderança; o contrato não prevê cancelar.
    expect(await raizes.findByRole('button', { name: 'Solicitação enviada' })).toBeDisabled();
  });

  it('verifica o código e mostra a equipe encontrada', async () => {
    const user = userEvent.setup();
    renderPage();

    const code = await screen.findByLabelText('Código de convite');
    await user.type(code, 'xx');
    await user.click(screen.getByRole('button', { name: 'Verificar código' }));
    expect(await screen.findByText(/Código inválido/)).toBeInTheDocument();

    await user.clear(code);
    await user.type(code, 'dx27-cr22');
    await user.click(screen.getByRole('button', { name: 'Verificar código' }));
    const found = within(await screen.findByRole('status', { name: 'Equipe encontrada' }));
    expect(found.getByText('Cidade em Rede')).toBeInTheDocument();
    expect(leadershipLine(found)).toEqual([expect.stringMatching(/^Liderança · \S/), 1]);
    expect(found.getByRole('button', { name: /Solicitar entrada/ })).toBeEnabled();

    // Equipe lotada não aparece na lista de equipes com vagas.
    await user.clear(code);
    await user.type(code, 'DX27-MF24');
    await user.click(screen.getByRole('button', { name: 'Verificar código' }));
    expect(await screen.findByText(/Nenhuma equipe com vagas encontrada/)).toBeInTheDocument();
  });

  it('bloqueia a entrada em equipe lotada', async () => {
    server.use(
      http.get('*/api/teams', () =>
        HttpResponse.json({
          count: 1,
          next: null,
          previous: null,
          results: [
            {
              id: 24,
              name: 'Mente em Foco',
              code: 'DX27-MF24',
              member_count: 6,
              available_slots: 0,
              courses: [],
            },
          ],
        }),
      ),
    );
    renderPage();

    const card = await teamCard('Mente em Foco');
    expect(card.getByRole('button', { name: 'Equipe completa' })).toBeDisabled();
  });

  it('bloqueia as ações quando o prazo de formação terminou', async () => {
    const past = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
    server.use(
      withoutTeam({
        stages: [
          {
            stage: {
              id: 2,
              order: 1,
              name: 'Formação das equipes',
              kind: 'FORMATION',
              starts_at: past(20),
              ends_at: past(1),
              scored: false,
              evaluation_ends_at: null,
              max_score: null,
              phase_status: 'FINISHED',
            },
            deliverable_status: null,
            score: null,
          },
        ],
      }),
    );
    renderPage();

    expect(await screen.findByText(/O prazo de formação terminou/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Criar equipe' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Buscar colegas' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Verificar código' })).toBeDisabled();
    const raizes = await teamCard('Raízes do Futuro');
    expect(raizes.getByRole('button', { name: /Solicitar entrada/ })).toBeDisabled();
  });

  it('orienta quem já participa de uma equipe', async () => {
    server.use(http.get('*/api/me/dashboard', () => HttpResponse.json(buildStudentDashboard())));
    renderPage();

    expect(
      await screen.findByText('Você já participa da equipe Equipe Aurora.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver minha equipe' })).toHaveAttribute(
      'href',
      '/academico/equipe',
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Criar equipe' })).toBeDisabled(),
    );
  });
});
