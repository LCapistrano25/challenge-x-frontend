import { getApiError } from '@/shared/lib/api-error';

/** Mensagens dos códigos de erro de etapas, critérios e pontuações (openapi, tag editions). */
const MESSAGES: Record<string, string> = {
  edition_published: 'A configuração está congelada após a publicação do edital.',
  edition_closed: 'A edição está encerrada e não pode ser alterada.',
  stage_position_taken: 'Já existe etapa nesta posição.',
  criterion_name_taken: 'Já existe critério com este nome.',
  criterion_in_use_by_evaluations: 'Há avaliações iniciadas em etapa que usa o critério.',
  tiebreak_order_taken: 'Já existe critério nesta posição de desempate.',
  final_form_has_answers: 'O formulário já tem respostas e não pode mais ser alterado.',
  final_form_empty: 'Adicione ao menos uma pergunta antes de publicar.',
  final_form_already_published: 'O formulário já está publicado.',
  no_scored_stages: 'A edição não tem etapa de entrega pontuada.',
  results_already_approved: 'O resultado já foi homologado.',
  results_not_calculated: 'Calcule o resultado antes deste passo.',
  results_outdated: 'As notas mudaram depois do cálculo. Calcule o resultado de novo.',
  results_pending_scores: 'Há projetos com nota de etapa pendente.',
  no_finalists: 'Escolha os finalistas antes deste passo.',
  finalist_already_evaluated: 'Um finalista já avaliado não pode sair da lista.',
  awards_not_calculated: 'Calcule o pódio antes de homologar.',
  course_name_taken: 'Já existe curso com este nome.',
  course_in_use: 'O curso está em uso e só pode ser desativado.',
  sdg_in_use: 'A ODS está em uso e não pode ser removida.',
  sdg_number_taken: 'Já existe ODS com este número.',
  criterion_linked_to_stage: 'O critério está vinculado a uma etapa e não pode ser excluído.',
  edition_not_in_setup: 'A edição já foi publicada e não pode mais ser excluída.',
  edition_not_published: 'Só uma edição publicada permite esta ação.',
  edition_already_closed: 'A edição já foi encerrada.',
  stage_deadline_closed: 'O prazo desta etapa já venceu e não pode mais ser adiado.',
  deadline_extension_already_granted: 'A equipe já tem prorrogação nesta etapa.',
  // Editais e avaliadores (task #24; códigos da proposta em docs/api/propostas).
  draft_exists: 'Já existe uma minuta em aberto nesta edição; edite-a ou publique-a antes.',
  edition_not_ready: 'A edição ainda tem pendências de configuração para publicar.',
  unsupported_file_type: 'Formato não aceito. Envie o edital em PDF.',
  file_too_large: 'O arquivo passa do limite de 10 MB.',
  evaluator_already_linked: 'O avaliador já está vinculado a esta edição.',
  email_taken: 'Já existe usuário com este e-mail; vincule o avaliador existente.',
  invitation_not_accepted: 'As atribuições só são liberadas depois do aceite do convite.',
  assignment_conflict: 'O avaliador participa da equipe e não pode avaliá-la.',
};

/** Primeira mensagem de campo em `details` (validation_error do DRF), se houver. */
function firstDetail(details: unknown): string | null {
  if (!details || typeof details !== 'object') return null;
  for (const value of Object.values(details as Record<string, unknown>)) {
    if (typeof value === 'string') return value;
    if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  }
  return null;
}

export function describeSetupError(error: unknown, fallback: string): string {
  const apiError = getApiError(error);
  if (!apiError) return fallback;
  return MESSAGES[apiError.code] ?? firstDetail(apiError.details) ?? (apiError.message || fallback);
}

export const setupErrorCode = (error: unknown) => getApiError(error)?.code ?? null;
