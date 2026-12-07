/**
 * Conteúdo institucional da landing pública, transcrito do Regulamento do Projeto Desafio X.
 * Datas, status das etapas, edital e projetos NÃO ficam aqui: vêm da API (RF44/RF45).
 */

/** As 5 ODS selecionadas no regulamento (introdução e Art. 19), com as cores oficiais da ONU. */
export const OFFICIAL_SDGS = [
  { number: 1, title: 'Erradicação da Pobreza', color: 'var(--color-ods1)' },
  { number: 2, title: 'Fome Zero e Agricultura Sustentável', color: 'var(--color-ods2)' },
  { number: 3, title: 'Saúde e Bem-Estar', color: 'var(--color-ods3)' },
  { number: 9, title: 'Indústria, Inovação e Infraestrutura', color: 'var(--color-ods9)' },
  { number: 16, title: 'Paz, Justiça e Instituições Eficazes', color: 'var(--color-ods16)' },
] as const;

/** Cores em hex para a cena 3D (o WebGL não lê variáveis CSS). */
export const SDG_HEX = ['#e5243b', '#dda63a', '#4c9f38', '#fd6925', '#00689d'] as const;

/** Art. 1º — objetivos. */
export const OBJECTIVES = [
  'Formar e capacitar estudantes para exercitar competências técnicas e socioemocionais.',
  'Estimular a resolução de situações-problema e o aprimoramento de ideias inovadoras nas ODS.',
  'Potencializar um ambiente favorável a soluções alinhadas às demandas socioambientais.',
  'Promover a educação e a cultura empreendedora.',
] as const;

/** Competências citadas na introdução do regulamento. */
export const SKILLS = [
  'Resolver problemas complexos',
  'Pensamento crítico',
  'Criatividade',
  'Liderança',
  'Trabalho em equipe',
  'Inovação',
  'Empreendedorismo',
  'Tomada de decisão',
] as const;

/** Números que o regulamento fixa (Arts. 2, 11, 19 e 22). */
export const KEY_FIGURES = [
  { value: '3–5', label: 'estudantes por equipe, de um ou mais cursos' },
  { value: '5', label: 'ODS da ONU como ponto de partida' },
  { value: '2', label: 'categorias de projeto' },
  { value: '7', label: 'critérios na rubrica de avaliação' },
] as const;

/** Art. 2º. */
export const CATEGORIES = [
  { name: 'Protótipos e Artefatos' },
  { name: 'Processos, Protocolos, Metodologias e Ferramentas' },
] as const;

/** Art. 22, Quadro 1 — critérios da rubrica (cada um vale de 0 a 10). */
export const CRITERIA = [
  'Observância das regras propostas',
  'Aplicabilidade do projeto',
  'Responsabilidade social junto à comunidade externa',
  'Clareza e objetividade dos resultados',
  'Potencial de inovação',
  'Criatividade na solução do problema',
  'Potencial técnico-científico',
] as const;

/** Capítulos IV, V, VI e X — regras de participação. */
export const PARTICIPATION_RULES = [
  'Acadêmicos do 1º ao 8º período (cursos de 10 períodos) ou do 1º ao 6º (cursos de 8 períodos). No último ano, a participação é facultativa.',
  'Equipes de 3 a 5 estudantes, com um líder; cada aluno participa de uma única equipe.',
  'Todo projeto precisa estar alinhado a uma das 5 ODS do edital e resultar em algo tangível, não em um artigo.',
  'Plágio, conduta antiética ou equipe com menos de 3 integrantes levam à desclassificação.',
] as const;

/** Capítulos IX e X — reconhecimento. */
export const RECOGNITION = [
  { value: '3', label: 'primeiros lugares premiados em cada categoria, por avaliadores externos' },
  { value: '20h', label: 'de atividades complementares para quem conclui todas as fases' },
  { value: '40h', label: 'para os finalistas da apresentação final' },
] as const;
