/** Cadastro inicial de toda edição nova, como a API grava (Quadro 1 do regulamento). */

const LEVELS = [
  'Insatisfatório (0 a 2,5)',
  'Regular (2,6 a 5,0)',
  'Bom (5,1 a 7,4)',
  'Excelente (7,5 a 10)',
];
const rubric = (...texts: string[]) => LEVELS.map((level, i) => `${level}: ${texts[i]}`).join('\n');

const OFF_TOPIC = 'Não atendeu à temática proposta.';
const PARTIAL = 'Elaborou o projeto parcialmente.';

export const DEFAULT_CATEGORIES = [
  'A) Protótipos e Artefatos',
  'B) Processos, Protocolos, Metodologias e Ferramentas',
];

/** [nome, tiebreak_order, rubrica] */
export const DEFAULT_CRITERIA: [string, number | null, string][] = [
  [
    'Observância das regras propostas',
    1,
    rubric(
      'Não obedeceu às regras.',
      'Apresentou proposta fora das regras (deficiência no padrão).',
      'Atendeu a proposta, porém superficialmente e, incompleta.',
      'Atendeu a proposta de forma adequada, completa.',
    ),
  ],
  [
    'Aplicabilidade do Projeto',
    null,
    rubric(
      OFF_TOPIC,
      PARTIAL,
      'Elaborou o projeto, mas não resultou em ação aplicável.',
      'O projeto possui aplicação prática.',
    ),
  ],
  [
    'Responsabilidade Social junto à comunidade externa',
    null,
    rubric(
      OFF_TOPIC,
      PARTIAL,
      'Elaborou o projeto, mas não resultou em atender às necessidades da comunidade.',
      'O projeto atende às necessidades da comunidade.',
    ),
  ],
  [
    'Clareza e objetividade dos resultados',
    2,
    rubric(
      OFF_TOPIC,
      PARTIAL,
      'Elaborou o projeto, mas não apresenta clareza e objetividade dos resultados.',
      'O projeto apresenta clareza e objetividade dos resultados.',
    ),
  ],
  [
    'Potencial de Inovação',
    null,
    rubric(
      OFF_TOPIC,
      PARTIAL,
      'Elaborou o projeto, mas não apresenta capacidade de contribuir para inovação de produtos, serviços, processos, negócios ou gestão.',
      'O projeto apresenta capacidade de contribuir para inovação de produtos, serviços, processos, negócios ou gestão.',
    ),
  ],
  [
    'Criatividade na Solução do Problema',
    null,
    rubric(
      OFF_TOPIC,
      PARTIAL,
      'Elaborou o projeto, mas não apresenta contribuição criativa por meio do uso de métodos eficientes e confiáveis para resolver o problema.',
      'O projeto apresenta contribuição criativa por meio do uso de métodos eficientes e confiáveis para resolver o problema.',
    ),
  ],
  [
    'Potencial técnico-científico',
    null,
    rubric(
      OFF_TOPIC,
      PARTIAL,
      'Elaborou o projeto, mas não atende ao método científico, técnicas e instrumentos de pesquisa, de maneira coerente e coesa.',
      'O projeto atende ao método científico, técnicas e instrumentos de pesquisa, de maneira coerente e coesa.',
    ),
  ],
];
