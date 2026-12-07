import type { CanvasContent, LegacyCanvasContent } from '../types';

/** Canvas de 6 blocos, na ordem do formulário; `hint` é a dica fixa de cada bloco. */
export const CANVAS_BLOCKS: readonly { key: keyof CanvasContent; label: string; hint: string }[] = [
  {
    key: 'value_propositions',
    label: 'Proposta de valor',
    hint: 'Que problema vocês resolvem e por que a solução vale a pena?',
  },
  {
    key: 'target_audience',
    label: 'Público-alvo',
    hint: 'Quem vai usar ou se beneficiar? Descreva o grupo principal.',
  },
  {
    key: 'channels_relationships',
    label: 'Canais e relacionamento',
    hint: 'Como o público conhece, acessa e continua usando a solução?',
  },
  {
    key: 'key_activities_resources',
    label: 'Atividades e recursos-chave',
    hint: 'O que precisa ser feito, e com quais pessoas, equipamentos e conhecimentos?',
  },
  {
    key: 'key_partnerships',
    label: 'Parcerias-chave',
    hint: 'Quem de fora da equipe ajuda a fazer acontecer?',
  },
  {
    key: 'costs_sustainability',
    label: 'Custos e sustentabilidade',
    hint: 'Quanto custa manter e de onde vem o recurso?',
  },
];

/** Formato antigo de 9 blocos (só leitura), na ordem de leitura do celular. */
export const LEGACY_CANVAS_BLOCKS: readonly { key: keyof LegacyCanvasContent; label: string }[] = [
  { key: 'customer_segments', label: 'Segmentos de clientes' },
  { key: 'value_propositions', label: 'Proposta de valor' },
  { key: 'channels', label: 'Canais' },
  { key: 'customer_relationships', label: 'Relacionamento' },
  { key: 'revenue_streams', label: 'Fontes de receita' },
  { key: 'key_resources', label: 'Recursos-chave' },
  { key: 'key_activities', label: 'Atividades-chave' },
  { key: 'key_partnerships', label: 'Parcerias-chave' },
  { key: 'cost_structure', label: 'Estrutura de custos' },
];

const LEGACY_ONLY = [
  'customer_segments',
  'channels',
  'customer_relationships',
  'revenue_streams',
  'key_resources',
  'key_activities',
  'cost_structure',
];

/** O `content` de leitura é `oneOf` por chaves: uma chave só do formato antigo basta. */
export const isLegacyCanvas = (content: object | null | undefined) =>
  content != null && LEGACY_ONLY.some((key) => key in content);
