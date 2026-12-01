/**
 * O back-end grava em `Notification.link` caminhos que não são rotas do front
 * (ex.: "/projects/26/scores"). Aqui viram a tela do aluno correspondente.
 */
const STUDENT_PATHS: [RegExp, string][] = [
  [/^\/projects\/\d+\/scores$/, '/academico/notas'],
  [/^\/projects\/\d+\/deliverables$/, '/academico/projeto'],
  [/^\/equipes\/\d+$/, '/academico/equipe'],
  [/^\/convites\/\d+$/, '/academico'],
  [/^\/support\/tickets\/\d+$/, '/academico/duvidas'],
];

/** Destino da notificação na área do aluno; `null` quando não há tela para o link. */
export function studentNotificationPath(link: string | null | undefined): string | null {
  if (!link) return null;
  if (link.startsWith('/academico')) return link;
  return STUDENT_PATHS.find(([pattern]) => pattern.test(link))?.[1] ?? null;
}
