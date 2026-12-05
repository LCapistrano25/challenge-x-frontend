import { getApiError } from '@/shared/lib/api-error';
import type { StageVideo } from '@/shared/types/api';

/** Limites do contrato (StageVideosUpdate). */
export const STAGE_VIDEOS_LIMIT = 10;
export const STAGE_VIDEO_TITLE_LIMIT = 150;
export const STAGE_VIDEO_URL_LIMIT = 500;

type RowErrors = Record<number, Partial<StageVideo>>;
export interface StageVideoErrors {
  rows: RowErrors;
  general?: string;
}

export const trimStageVideos = (videos: StageVideo[]) =>
  videos.map((video) => ({ title: video.title.trim(), url: video.url.trim() }));

function urlError(url: string) {
  if (!url) return 'Informe o link.';
  if (url.length > STAGE_VIDEO_URL_LIMIT) return `Use até ${STAGE_VIDEO_URL_LIMIT} caracteres.`;
  if (!/^https?:\/\/[^\s/]\S*$/i.test(url)) return 'Informe um link http:// ou https://.';
  return undefined;
}

/** Erros por linha (a partir de 0) de uma lista já sem espaços nas pontas. */
export function validateStageVideos(videos: StageVideo[]): RowErrors {
  const rows: RowErrors = {};
  videos.forEach((video, index) => {
    const title = !video.title
      ? 'Informe o título.'
      : video.title.length > STAGE_VIDEO_TITLE_LIMIT
        ? `Use até ${STAGE_VIDEO_TITLE_LIMIT} caracteres.`
        : undefined;
    const url = urlError(video.url);
    if (title || url) rows[index] = { title, url };
  });
  return rows;
}

const first = (value: unknown) =>
  Array.isArray(value) && typeof value[0] === 'string' ? value[0] : undefined;

/**
 * `details.videos` do 400: lista de mensagens (quantidade, título longo, link inválido) ou objeto
 * por índice (título em branco, campo ausente ou extra). Null quando o erro é de outro tipo.
 */
export function stageVideoApiErrors(error: unknown): StageVideoErrors | null {
  const details = getApiError(error)?.details as { videos?: unknown } | null | undefined;
  const videos = details?.videos;
  if (!videos || typeof videos !== 'object') return null;
  const rows: RowErrors = {};
  const general: string[] = [];
  for (const [index, value] of Object.entries(videos)) {
    if (typeof value === 'string') {
      general.push(value);
      continue;
    }
    const { title, url, ...others } = (value ?? {}) as Record<string, unknown>;
    if (first(title) || first(url)) rows[Number(index)] = { title: first(title), url: first(url) };
    for (const [field, messages] of Object.entries(others)) {
      const message = first(messages);
      if (message) general.push(`Vídeo ${Number(index) + 1}, ${field}: ${message}`);
    }
  }
  if (general.length === 0 && Object.keys(rows).length === 0) return null;
  return { rows, general: general.join(' ') || undefined };
}
