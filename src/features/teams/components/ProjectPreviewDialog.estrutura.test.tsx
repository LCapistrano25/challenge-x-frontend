import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { TeamProjectSummary } from '../types';
import { ProjectPreviewDialog } from './ProjectPreviewDialog';

const project: TeamProjectSummary = {
  title: 'Monitoramento de água',
  summary: 'Sensores e painel.',
  objective: 'Reduzir o desperdício.',
  challenge: {
    id: 15,
    description: 'Reduzir o desperdício de água.',
    course: { id: 1, name: 'Engenharia de Software' },
    sdg: { id: 6, number: 6, title: 'Água potável e saneamento' },
  },
  category: { id: 2, name: 'Protótipos e Artefatos' },
  problem: 'Perda de água na rede.',
  methodology: 'Sensores e coleta semanal.',
  target_audience: 'Moradores do bairro.',
  location: 'Campus Sul',
  advisor_name: 'Ana Souza',
  reference_url: 'https://exemplo.org/projeto',
};

async function open(value: TeamProjectSummary | null, teamName = 'Aurora') {
  render(<ProjectPreviewDialog teamName={teamName} project={value} />);
  await userEvent.click(screen.getByRole('button', { name: 'Ver projeto' }));
  return await screen.findByRole('dialog');
}

function sectionOf(dialog: HTMLElement, heading: string) {
  return within(within(dialog).getByRole('heading', { name: heading }).closest('section')!);
}

const texts = (els: HTMLElement[]) => els.map((el) => el.textContent);

describe('ProjectPreviewDialog, cabeçalho', () => {
  it('o título do diálogo é o h2 com a equipe e o projeto', async () => {
    const dialog = await open(project);

    expect(
      within(dialog).getByRole('heading', {
        level: 2,
        name: 'Equipe Aurora Monitoramento de água',
      }),
    ).toBeInTheDocument();
  });

  it.each([
    ['Equipe Maravilha', 'Equipe Maravilha Monitoramento de água'],
    ['equipe maravilha', 'equipe maravilha Monitoramento de água'],
    ['EQUIPE X', 'EQUIPE X Monitoramento de água'],
    ['Equipe', 'Equipe Monitoramento de água'],
  ])('nome %j já começa com "Equipe": não repete', async (teamName, nome) => {
    await open(project, teamName);

    expect(screen.getByRole('dialog', { name: nome })).toBeInTheDocument();
  });

  it.each([
    ['Equipamento', 'Equipe Equipamento Monitoramento de água'],
    ['Super Equipe', 'Equipe Super Equipe Monitoramento de água'],
  ])('nome %j não começa com a palavra "Equipe": ganha o prefixo', async (teamName, nome) => {
    await open(project, teamName);

    expect(screen.getByRole('dialog', { name: nome })).toBeInTheDocument();
  });

  it.each(['', '   '])('título %j: o cabeçalho diz "Projeto"', async (title) => {
    await open({ ...project, title });

    expect(screen.getByRole('dialog', { name: 'Equipe Aurora Projeto' })).toBeInTheDocument();
  });

  it('sem projeto: cabeçalho "Projeto", sem etiquetas nem seções', async () => {
    const dialog = await open(null);

    expect(screen.getByRole('dialog', { name: 'Equipe Aurora Projeto' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('list')).not.toBeInTheDocument();
    expect(within(dialog).queryAllByRole('heading', { level: 3 })).toEqual([]);
  });
});

describe('ProjectPreviewDialog, etiquetas', () => {
  it('curso, ODS e eixo, nesta ordem, numa lista', async () => {
    const dialog = await open(project);

    const items = within(within(dialog).getByRole('list')).getAllByRole('listitem');
    expect(texts(items)).toEqual([
      'Curso do desafio: Engenharia de Software',
      'ODS 6 · Água potável e saneamento',
      'Eixo: Protótipos e Artefatos',
    ]);
  });

  it.each([
    ['eixo nulo', { category: null }],
    ['eixo só com espaços', { category: { id: 2, name: '  ' } }],
  ])('%s: a etiqueta do eixo some', async (_, patch) => {
    const dialog = await open({ ...project, ...patch });

    const items = within(within(dialog).getByRole('list')).getAllByRole('listitem');
    expect(texts(items)).toEqual([
      'Curso do desafio: Engenharia de Software',
      'ODS 6 · Água potável e saneamento',
    ]);
  });

  it('curso sem nome: a etiqueta do curso some e o ODS fica', async () => {
    const dialog = await open({
      ...project,
      challenge: { ...project.challenge, course: { id: 1, name: ' ' } },
      category: null,
    });

    const items = within(within(dialog).getByRole('list')).getAllByRole('listitem');
    expect(texts(items)).toEqual(['ODS 6 · Água potável e saneamento']);
    expect(dialog.querySelector('[data-course-icon]')).toBeNull();
  });
});

describe('ProjectPreviewDialog, seções', () => {
  it('descrição do desafio vazia: a seção Desafio some e as outras ficam', async () => {
    const dialog = await open({
      ...project,
      challenge: { ...project.challenge, description: '  ' },
    });

    expect(texts(within(dialog).getAllByRole('heading', { level: 3 }))).toEqual([
      'A ideia',
      'Como vai funcionar',
    ]);
  });

  it('tudo vazio: só as etiquetas, nenhuma seção', async () => {
    const dialog = await open({
      ...project,
      summary: '',
      objective: '',
      problem: '',
      methodology: '',
      target_audience: '',
      location: '',
      advisor_name: '',
      reference_url: '',
      challenge: { ...project.challenge, description: '' },
    });

    expect(within(dialog).queryAllByRole('heading', { level: 3 })).toEqual([]);
    expect(within(dialog).queryAllByRole('term')).toEqual([]);
    expect(within(dialog).getByRole('list')).toBeInTheDocument();
  });

  it('seção com um campo só mostra só esse campo', async () => {
    const dialog = await open({ ...project, summary: '', objective: 'Só o objetivo.' });

    const ideia = sectionOf(dialog, 'A ideia');
    expect(texts(ideia.getAllByRole('term'))).toEqual(['Objetivo']);
    expect(texts(ideia.getAllByRole('definition'))).toEqual(['Só o objetivo.']);
  });

  it('cada rótulo fica pareado com o seu valor, na ordem da seção', async () => {
    const dialog = await open(project);

    const ideia = sectionOf(dialog, 'A ideia');
    expect(texts(ideia.getAllByRole('term'))).toEqual(['Resumo', 'Objetivo']);
    expect(texts(ideia.getAllByRole('definition'))).toEqual([
      'Sensores e painel.',
      'Reduzir o desperdício.',
    ]);
    const como = sectionOf(dialog, 'Como vai funcionar');
    expect(texts(como.getAllByRole('term'))).toEqual([
      'Problema identificado',
      'Metodologia e plano de desenvolvimento',
      'Público beneficiado',
      'Local de aplicação',
      'Orientação docente',
      'Link de referência',
    ]);
    expect(texts(como.getAllByRole('definition'))).toEqual([
      'Perda de água na rede.',
      'Sensores e coleta semanal.',
      'Moradores do bairro.',
      'Campus Sul',
      'Ana Souza',
      'Abrir referência (abre em outra aba)',
    ]);
  });

  it('campos omitidos no meio não deixam rótulo órfão nem trocam os pares', async () => {
    const dialog = await open({ ...project, methodology: '', location: ' ' });

    const como = sectionOf(dialog, 'Como vai funcionar');
    expect(texts(como.getAllByRole('term'))).toEqual([
      'Problema identificado',
      'Público beneficiado',
      'Orientação docente',
      'Link de referência',
    ]);
    expect(texts(como.getAllByRole('definition')).slice(0, 3)).toEqual([
      'Perda de água na rede.',
      'Moradores do bairro.',
      'Ana Souza',
    ]);
  });
});

describe('ProjectPreviewDialog, link de referência', () => {
  it.each(['javascript:alert(1)', 'exemplo.org', 'ftp://exemplo.org'])(
    '%j não vira nenhum <a>, nem sem href',
    async (reference_url) => {
      const dialog = await open({ ...project, reference_url });

      expect(dialog.querySelector('a')).toBeNull();
      expect(sectionOf(dialog, 'Como vai funcionar').getByText(reference_url)).toBeVisible();
    },
  );

  it('URL em outro campo continua texto: só o link de referência vira <a>', async () => {
    const dialog = await open({
      ...project,
      problem: 'https://exemplo.org/problema',
      advisor_name: 'https://exemplo.org/ana',
      reference_url: '',
    });

    expect(dialog.querySelector('a')).toBeNull();
    expect(within(dialog).getByText('https://exemplo.org/problema')).toBeInTheDocument();
  });

  it('link válido é o único <a> do diálogo', async () => {
    const dialog = await open(project);

    const links = dialog.querySelectorAll('a');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', 'https://exemplo.org/projeto');
  });
});
