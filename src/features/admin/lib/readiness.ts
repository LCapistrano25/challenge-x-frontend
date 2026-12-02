import type { Challenge } from '../api/editions.api';
import type { AdminEdition, Stage } from '../types';
import { formatPoints } from './score';
import { stagesTotal, totalSituation } from './stages';

/**
 * O que uma edição precisa para publicar o edital. Quem decide é o backend
 * (`GET .../publication-readiness`, chaves de `publication_pending`): com `pending`, o estado e o
 * texto dos obrigatórios vêm dele. O cálculo local só dá contagens, dependências e a fase final.
 */
export type ItemState = 'done' | 'todo' | 'attn' | 'blocked' | 'locked';

export interface ReadinessItem {
  key: string;
  title: string;
  detail: string;
  state: ItemState;
  /** Obrigatório para publicar. Fora disso é recomendado ou da fase final. */
  required: boolean;
  to: string;
  action: string;
  dependsOn?: string;
}

export interface ReadinessGroup {
  title: string;
  items: ReadinessItem[];
}

export interface ReadinessInput {
  edition: Pick<AdminEdition, 'name' | 'min_members' | 'max_members' | 'status'>;
  /** Cursos ativos (valem para todas as edições). */
  courseIds: number[];
  /** ODS habilitadas na edição. */
  enabledSdgIds: number[];
  categories: number;
  challenges: Challenge[];
  stages: Stage[];
  criteria: number;
  /** Quantidade de critérios vinculados a cada etapa pontuada, por id da etapa. */
  stageCriteria: Map<number, number>;
  rubricsToReview: number;
  /** Pendências da rota de prontidão (só em SETUP); `null` calcula tudo localmente. */
  pending: Record<string, string> | null;
  evaluators: number;
  finalForm: 'none' | 'draft' | 'published';
}

export interface Readiness {
  groups: ReadinessGroup[];
  done: number;
  total: number;
  ready: boolean;
  blockers: { title: string; text: string }[];
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function computeReadiness(input: ReadinessInput): Readiness {
  const { edition, stages } = input;
  const scored = stages.filter((stage) => stage.scored);
  const setup = edition.status === 'SETUP';

  const validChallenges = input.challenges.filter(
    (c) =>
      c.active && input.courseIds.includes(c.course.id) && input.enabledSdgIds.includes(c.sdg.id),
  );
  const shortTeachers = input.pending?.teachers;
  const total = stagesTotal(stages);
  const situation = totalSituation(total);
  const withoutCriteria = scored.filter((stage) => !input.stageCriteria.get(stage.id));
  const limitsOk =
    edition.min_members >= 1 &&
    edition.max_members <= 20 &&
    edition.min_members <= edition.max_members;

  const item = (
    key: string,
    title: string,
    state: ItemState,
    detail: string,
    to: string,
    action: string,
    extra: Partial<ReadinessItem> = {},
  ): ReadinessItem => ({ key, title, state, detail, to, action, required: true, ...extra });

  const base: ReadinessItem[] = [
    item(
      'team_limits',
      'Dados e limites de equipe',
      limitsOk ? 'done' : 'todo',
      limitsOk
        ? `${edition.name ?? 'Edição'} · de ${edition.min_members} a ${edition.max_members} integrantes por equipe`
        : 'Revise o mínimo e o máximo de integrantes (de 1 a 20).',
      'edit',
      'Editar',
    ),
    item(
      'courses',
      'Cursos e domínios ativos',
      input.courseIds.length ? 'done' : 'todo',
      input.courseIds.length
        ? `${plural(input.courseIds.length, 'curso ativo', 'cursos ativos')} · vale para todas as edições`
        : 'Cadastre ao menos um curso ativo.',
      '/admin/cursos-professores',
      input.courseIds.length ? 'Ver' : 'Cadastrar',
    ),
    item(
      'sdgs',
      'ODS habilitadas',
      input.enabledSdgIds.length ? 'done' : 'todo',
      input.enabledSdgIds.length
        ? plural(input.enabledSdgIds.length, 'ODS habilitada', 'ODS habilitadas')
        : 'Habilite ao menos uma ODS na edição.',
      '/admin/ods-desafios',
      input.enabledSdgIds.length ? 'Editar' : 'Habilitar',
    ),
    item(
      'categories',
      'Categorias',
      input.categories ? 'done' : 'todo',
      input.categories
        ? plural(input.categories, 'categoria cadastrada', 'categorias cadastradas')
        : 'Nenhuma categoria cadastrada.',
      '/admin/ods-desafios',
      input.categories ? 'Editar' : 'Cadastrar',
    ),
    item(
      'challenges',
      'Desafios',
      validChallenges.length ? 'done' : 'todo',
      validChallenges.length
        ? plural(validChallenges.length, 'desafio ativo', 'desafios ativos')
        : 'Nenhum desafio ativo de curso e ODS habilitados.',
      '/admin/ods-desafios',
      validChallenges.length ? 'Editar' : 'Cadastrar',
    ),
    validChallenges.length === 0
      ? item(
          'teachers',
          'Professores por curso',
          'blocked',
          'Cada curso com desafio precisa de professores ativos suficientes.',
          '/admin/professores',
          'Ver',
          { dependsOn: 'Desafios' },
        )
      : item(
          'teachers',
          'Professores por curso',
          shortTeachers ? 'todo' : 'done',
          shortTeachers ?? 'Todos os cursos com desafio têm professores ativos suficientes.',
          '/admin/professores',
          shortTeachers ? 'Vincular' : 'Ver',
        ),
  ];

  const evaluation: ReadinessItem[] = [
    item(
      'stages',
      'Etapas e prazos',
      situation.exact ? 'done' : stages.length ? 'attn' : 'todo',
      situation.exact
        ? `${plural(scored.length, 'etapa pontuada soma', 'etapas pontuadas somam')} 10,0 pontos`
        : stages.length
          ? `As etapas somam ${formatPoints(total)} de 10,0 pontos · ${situation.text.replace(' para 10,0', '').toLowerCase()}`
          : 'Nenhuma etapa cadastrada.',
      '/admin/etapas',
      situation.exact ? 'Editar' : 'Ajustar',
    ),
    item(
      'criteria',
      'Critérios',
      input.criteria ? 'done' : 'todo',
      input.criteria
        ? plural(input.criteria, 'critério cadastrado', 'critérios cadastrados')
        : 'Nenhum critério cadastrado.',
      '/admin/criterios-rubricas',
      input.criteria ? 'Ver' : 'Cadastrar',
    ),
    scored.length === 0
      ? item(
          'stage_criteria',
          'Critérios por etapa',
          'blocked',
          'Toda etapa pontuada precisa de ao menos um critério.',
          '/admin/criterios-rubricas/pontuacoes',
          'Ver',
          { dependsOn: 'Etapas e prazos' },
        )
      : item(
          'stage_criteria',
          'Critérios por etapa',
          withoutCriteria.length ? 'todo' : 'done',
          withoutCriteria.length
            ? `Sem critério: ${withoutCriteria.map((stage) => stage.name).join(', ')}.`
            : 'Toda etapa pontuada tem ao menos um critério.',
          '/admin/criterios-rubricas/pontuacoes',
          withoutCriteria.length ? 'Vincular' : 'Ver',
        ),
    item(
      'rubrics',
      'Rubricas de avaliação',
      input.criteria && !input.rubricsToReview ? 'done' : 'todo',
      input.rubricsToReview
        ? `${plural(input.rubricsToReview, 'critério a revisar', 'critérios a revisar')} · não impede a publicação`
        : 'Rubricas revisadas.',
      '/admin/criterios-rubricas/rubricas',
      'Revisar',
      { required: false },
    ),
  ];

  const lockedUnlessPublished = (state: ItemState): ItemState => (setup ? 'locked' : state);
  const final: ReadinessItem[] = [
    item(
      'evaluators',
      'Avaliadores externos',
      lockedUnlessPublished(input.evaluators ? 'done' : 'todo'),
      'Vincule a banca antes da etapa final.',
      '/admin/avaliadores',
      'Abrir',
      { required: false },
    ),
    item(
      'finalForm',
      'Formulário da avaliação final',
      lockedUnlessPublished(input.finalForm === 'published' ? 'done' : 'todo'),
      'Perguntas que a banca responde sobre cada projeto.',
      '/admin/avaliacao-final',
      'Abrir',
      { required: false },
    ),
    item(
      'results',
      'Resultado',
      lockedUnlessPublished(edition.status === 'CLOSED' ? 'done' : 'todo'),
      'Homologar depois da fase final.',
      '/admin/resultado',
      'Abrir',
      { required: false },
    ),
  ];

  const { pending } = input;
  if (pending) {
    // Pendência do backend sem item local (ex.: `published_edition`) vira linha própria, para o
    // checklist e a lista do que bloqueia contarem as mesmas coisas.
    const known = new Set([...base, ...evaluation].map((entry) => entry.key));
    const extra = Object.entries(pending)
      .filter(([key]) => !known.has(key))
      .map(([key, message]) =>
        key === 'published_edition'
          ? item(key, 'Edição publicada', 'todo', message, '/admin/edicoes', 'Ver edições')
          : item(key, 'Pendência', 'todo', message, 'edit', 'Abrir'),
      );
    base.unshift(...extra);
  }
  const required = [...base, ...evaluation].filter((entry) => entry.required);
  if (pending) {
    for (const entry of required) {
      const message = pending[entry.key];
      if (message) {
        entry.detail = message;
        if (entry.state === 'done') entry.state = 'todo';
      } else if (entry.state !== 'blocked') entry.state = 'done';
    }
  }
  const blockers = required
    .filter((entry) => entry.state !== 'done')
    .map((entry) => ({ title: entry.title, text: entry.detail }));

  return {
    groups: [
      { title: '1 · Base da edição', items: base },
      { title: '2 · Avaliação', items: evaluation },
      { title: 'Depois de publicar · fase final', items: final },
    ],
    done: required.filter((entry) => entry.state === 'done').length,
    total: required.length,
    ready: blockers.length === 0,
    blockers,
  };
}
