import type { Role } from '@/features/auth';

/**
 * O back-end grava em `Notification.link` caminhos de API que não são rotas do front
 * (ex.: "/projects/26/scores"). Cada perfil só recebe os links que sabe abrir; o `$1` leva o
 * número do caminho. Link sem correspondência não vira link.
 */
const PATHS: Record<Role, [RegExp, string][]> = {
  STUDENT: [
    [/^\/projects\/\d+\/scores$/, '/academico/notas'],
    [/^\/projects\/\d+\/deliverables$/, '/academico/projeto'],
    [/^\/equipes\/\d+$/, '/academico/equipe'],
    [/^\/convites\/\d+$/, '/academico'],
    [/^\/support\/tickets\/\d+$/, '/academico/duvidas'],
  ],
  TEACHER: [
    [/^\/teacher\/projects$/, '/professor'],
    [/^\/equipes\/\d+$/, '/professor/lideranca'],
  ],
  EXTERNAL_EVALUATOR: [[/^\/evaluator\/finalists$/, '/avaliador']],
  ADMIN: [
    [/^\/equipes\/(\d+)$/, '/admin/equipes/$1'],
    [/^\/support\/tickets\/\d+$/, '/admin/chamados'],
    [/^\/admin\/editions\/\d+\/evaluator-assignments$/, '/admin/distribuicao'],
    [/^\/admin\/editions\/(\d+)$/, '/admin/edicoes/$1'],
  ],
};

/** Destino da notificação para o perfil; `null` quando não há tela para o link. */
export function notificationPath(link: string | null | undefined, role: Role): string | null {
  if (!link) return null;
  // Só "/academico" exato ou "/academico/" com segmentos simples: sem "..", "%" nem "//".
  if (role === 'STUDENT' && /^\/academico(\/[\w-]+)*(\?[\w=&-]*)?$/.test(link)) return link;
  for (const [pattern, path] of PATHS[role]) {
    if (pattern.test(link)) return link.replace(pattern, path);
  }
  return null;
}

/** Destino da notificação na área do aluno. */
export const studentNotificationPath = (link: string | null | undefined) =>
  notificationPath(link, 'STUDENT');
