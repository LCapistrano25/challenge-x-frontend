import { AxiosError, type AxiosResponse } from 'axios';
import {
  EMPTY_PROJECT_FORM,
  describeTeamComposition,
  firstInvalidField,
  fromProjectDraft,
  isProjectIncomplete,
  projectDetailErrors,
  projectToDraft,
  toProjectWrite,
  toSdgOptions,
  validateProjectForm,
  type ProjectFormValues,
} from './project-registration';
import type { EligibleChallenge, Project } from '../types';

const filled: ProjectFormValues = {
  title: '  AgroConecta — da horta à comunidade ',
  categoryId: '1',
  challengeId: '17',
  summary: 'Plataforma digital para conectar agricultores familiares.',
  problem: 'Poucos canais digitais.',
  objective: 'Ampliar o acesso ao comércio local.',
  methodology: 'Entrevistas, protótipo e piloto.',
  targetAudience: 'Agricultores familiares',
  location: 'Campus sede',
  advisorName: '',
  advisorEmail: '',
  referenceUrl: '',
  accepted: true,
};

const challenge = (id: number, sdg: number, description: string): EligibleChallenge => ({
  id,
  description,
  course: { id: 1, name: 'Engenharia de Software' },
  sdg: { id: sdg, number: sdg, title: `Título ${sdg}` },
});

describe('validateProjectForm', () => {
  it('com a declaração já registrada, não exige a caixa', () => {
    expect(validateProjectForm({ ...filled, accepted: false }, true)).toEqual({});
  });

  it('aceita o formulário completo', () => {
    expect(validateProjectForm(filled)).toEqual({});
  });

  it('aceita objetivo vazio (opcional no contrato)', () => {
    expect(validateProjectForm({ ...filled, objective: '' })).toEqual({});
  });

  it('exige desafio, título, resumo, categoria e a declaração', () => {
    const errors = validateProjectForm(EMPTY_PROJECT_FORM);
    expect(Object.keys(errors)).toEqual([
      'challengeId',
      'title',
      'summary',
      'categoryId',
      'accepted',
    ]);
    expect(firstInvalidField(errors)).toBe('challengeId');
  });

  it('não aceita espaços como preenchimento', () => {
    expect(validateProjectForm({ ...filled, summary: '   ' }).summary).toBe(
      'Escreva o resumo da proposta.',
    );
  });

  it('limita o título a 200 e o resumo a 1.000 caracteres', () => {
    const errors = validateProjectForm({
      ...filled,
      title: 'a'.repeat(201),
      summary: 'b'.repeat(1001),
    });
    expect(errors.title).toBe('O título deve ter até 200 caracteres.');
    expect(errors.summary).toBe('O resumo deve ter até 1.000 caracteres.');
    expect(validateProjectForm({ ...filled, title: 'a'.repeat(200) }).title).toBeUndefined();
  });

  it('limita problema, objetivo e metodologia a 1.000 caracteres', () => {
    const long = 'c'.repeat(1001);
    const errors = validateProjectForm({
      ...filled,
      problem: long,
      objective: long,
      methodology: long,
    });
    expect(errors.problem).toBe('O texto deve ter até 1.000 caracteres.');
    expect(errors.objective).toBe('O texto deve ter até 1.000 caracteres.');
    expect(errors.methodology).toBe('O texto deve ter até 1.000 caracteres.');
  });

  it('limita público e local a 200 e o nome da orientação a 150, sem contar espaços', () => {
    const at = (size: number) => `  ${'d'.repeat(size)}  `;
    expect(
      validateProjectForm({
        ...filled,
        targetAudience: at(200),
        location: at(200),
        advisorName: at(150),
      }),
    ).toEqual({});
    expect(
      Object.keys(
        validateProjectForm({
          ...filled,
          targetAudience: at(201),
          location: at(201),
          advisorName: at(151),
        }),
      ),
    ).toEqual(['targetAudience', 'location', 'advisorName']);
  });

  it.each([
    'javascript:alert(1)',
    'ftp://example.com/a',
    'data:text/html,oi',
    `https://example.com/${'x'.repeat(1000)}`,
  ])('recusa o link %#', (referenceUrl) => {
    expect(validateProjectForm({ ...filled, referenceUrl }).referenceUrl).toMatch(/link válido/);
  });

  it('valida e-mail e link opcionais apenas quando preenchidos', () => {
    const errors = validateProjectForm({
      ...filled,
      advisorEmail: 'carla@',
      referenceUrl: 'github.com/equipe',
    });
    expect(errors.advisorEmail).toBe('Informe um e-mail válido.');
    expect(errors.referenceUrl).toMatch(/link válido/);
    expect(
      validateProjectForm({
        ...filled,
        advisorEmail: 'carla.mendes@universidade.edu.br',
        referenceUrl: 'https://github.com/conexaoverde/agroconecta',
      }),
    ).toEqual({});
  });
});

describe('preenchimento e incompletude', () => {
  it('volta ao formulário a partir dos dados do projeto', () => {
    expect(fromProjectDraft({ title: 'Ideia', challenge_id: 17, category_id: null })).toMatchObject(
      {
        title: 'Ideia',
        challengeId: '17',
        categoryId: '',
      },
    );
  });

  it('descarta desafio e categoria que deixaram de ser elegíveis', () => {
    const values = fromProjectDraft(
      { challenge_id: 99, category_id: 1 },
      {
        challenges: [challenge(17, 11, 'x')],
        categories: [{ id: 1, name: 'A', description: null }],
      },
    );
    expect(values.challengeId).toBe('');
    expect(values.categoryId).toBe('1');
  });

  it('formulário vazio sem rascunho', () => {
    expect(fromProjectDraft(null)).toEqual(EMPTY_PROJECT_FORM);
  });

  it('identifica projeto incompleto quando falta desafio, título, resumo ou categoria', () => {
    const base: Project = {
      id: 1,
      team_id: 12,
      edition_id: 3,
      challenge: challenge(17, 11, 'Descrição'),
      category: { id: 1, name: 'Categoria' },
      title: 'Título',
      summary: 'Resumo',
      objective: '',
      problem: '',
      methodology: '',
      target_audience: '',
      location: '',
      advisor_name: '',
      advisor_email: '',
      reference_url: '',
      declaration_accepted_at: null,
      details_editable_until: null,
      status: 'IN_PROGRESS',
      courses: [],
      created_at: '2026-11-01T00:00:00Z',
      updated_at: '2026-11-01T00:00:00Z',
    };
    expect(isProjectIncomplete(base)).toBe(false);
    expect(isProjectIncomplete({ ...base, challenge: null })).toBe(true);
    expect(isProjectIncomplete({ ...base, title: '' })).toBe(true);
    expect(isProjectIncomplete({ ...base, summary: '' })).toBe(true);
    expect(isProjectIncomplete({ ...base, category: null })).toBe(true);
  });
});

describe('toProjectWrite', () => {
  it('monta o corpo dos passos com ids numéricos e textos aparados', () => {
    expect(toProjectWrite(filled)).toEqual({
      challenge_id: 17,
      category_id: 1,
      title: 'AgroConecta — da horta à comunidade',
      summary: 'Plataforma digital para conectar agricultores familiares.',
      objective: 'Ampliar o acesso ao comércio local.',
      problem: 'Poucos canais digitais.',
      methodology: 'Entrevistas, protótipo e piloto.',
      target_audience: 'Agricultores familiares',
      location: 'Campus sede',
      advisor_name: '',
      advisor_email: '',
      reference_url: '',
      accept_declaration: true,
    });
  });

  it('não leva a declaração quando a caixa não foi marcada', () => {
    expect(toProjectWrite({ ...filled, accepted: false })).not.toHaveProperty('accept_declaration');
  });

  it('liga à caixa o erro da API sobre a declaração', () => {
    const error = new AxiosError('400', undefined, undefined, undefined, {
      status: 400,
      data: {
        error: {
          code: 'validation_error',
          message: 'Dados inválidos.',
          details: { accept_declaration: ['Aceite a declaração.'] },
        },
      },
    } as AxiosResponse);
    expect(projectDetailErrors(error)).toEqual({ accepted: 'Aceite a declaração.' });
  });

  it('envia vazio o campo preenchido só com espaços', () => {
    expect(toProjectWrite({ ...filled, location: '   ' }).location).toBe('');
  });

  it('recarrega na edição os 7 campos descritivos salvos', () => {
    const details = {
      problem: 'Problema',
      methodology: 'Metodologia',
      target_audience: 'Público',
      location: 'Local',
      advisor_name: 'Carla',
      advisor_email: 'carla@example.com',
      reference_url: 'https://example.com/repo',
    };
    const project = {
      challenge: null,
      category: null,
      title: 'T',
      summary: 'R',
      objective: '',
      ...details,
    } as unknown as Project;

    expect(fromProjectDraft(projectToDraft(project))).toMatchObject({
      problem: 'Problema',
      methodology: 'Metodologia',
      targetAudience: 'Público',
      location: 'Local',
      advisorName: 'Carla',
      advisorEmail: 'carla@example.com',
      referenceUrl: 'https://example.com/repo',
    });
  });
});

describe('toSdgOptions', () => {
  it('lista os desafios pela ODS, em ordem numérica, com o curso', () => {
    expect(toSdgOptions([challenge(17, 11, 'Comércio'), challenge(15, 6, 'Água')])).toEqual([
      { value: '15', label: 'ODS 6 · Título 6 (Engenharia de Software)' },
      { value: '17', label: 'ODS 11 · Título 11 (Engenharia de Software)' },
    ]);
  });

  it('diferencia desafios com a mesma ODS pela descrição', () => {
    const labels = toSdgOptions([challenge(1, 11, 'Mobilidade'), challenge(2, 11, 'Comércio')]).map(
      (option) => option.label,
    );
    expect(labels).toEqual([
      'ODS 11 · Título 11 (Engenharia de Software) — Comércio',
      'ODS 11 · Título 11 (Engenharia de Software) — Mobilidade',
    ]);
  });
});

describe('textos', () => {
  it('descreve a composição da equipe como no Figma', () => {
    expect(
      describeTeamComposition(
        ['Engenharia de Software', 'Engenharia de Software', 'Agronomia', 'Agronomia'],
        4,
      ),
    ).toBe('4 integrantes · Engenharia de Software e Agronomia');
    expect(describeTeamComposition(['Direito'], 1)).toBe('1 integrante · Direito');
  });
});

describe('projectDetailErrors', () => {
  const apiError = (details: object) =>
    new AxiosError('400', undefined, undefined, undefined, {
      status: 400,
      data: { error: { code: 'validation_error', message: 'Dados inválidos.', details } },
    } as AxiosResponse);

  it('leva cada campo da API ao campo do formulário e ignora o que não está na tela', () => {
    expect(
      projectDetailErrors(
        apiError({ target_audience: ['Longo.'], advisor_name: ['Inválido.'], outro: ['x'] }),
      ),
    ).toEqual({ targetAudience: 'Longo.', advisorName: 'Inválido.' });
  });

  it('sem erro de campo, não devolve nada', () => {
    expect(projectDetailErrors(new Error('rede'))).toEqual({});
  });
});
