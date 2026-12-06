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

// Mesmas regras do URLValidator do Django, que a API usa: o erro aparece na linha, antes do envio.
const LETTERS = String.raw`a-z\u00a1-\uffff`;
const IPV4 = String.raw`(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)`;
const IPV6 = String.raw`\[[0-9a-f:.]+\]`;
const HOSTNAME = `[${LETTERS}0-9](?:[${LETTERS}0-9-]{0,61}[${LETTERS}0-9])?`;
const DOMAIN = String.raw`(?:\.(?!-)[${LETTERS}0-9-]{1,63}(?<!-))*`;
const TLD = String.raw`\.(?!-)(?:[${LETTERS}-]{2,63}|xn--[a-z0-9]{1,59})(?<!-)\.?`;
const HOST = `(?:${IPV4}|${IPV6}|${HOSTNAME}${DOMAIN}${TLD}|localhost)`;
const URL_PATTERN = new RegExp(
  String.raw`^https?://(?:[^\s:@/]+(?::[^\s:@/]*)?@)?${HOST}(?::\d{1,5})?(?:[/?#]\S*)?$`,
  'i',
);

/** O construtor URL barra o que a expressão deixa passar: IPv6 e porta fora da faixa. */
function isWebUrl(url: string) {
  if (!URL_PATTERN.test(url)) return false;
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

function urlError(url: string) {
  if (!url) return 'Informe o link.';
  if (url.length > STAGE_VIDEO_URL_LIMIT) return `Use até ${STAGE_VIDEO_URL_LIMIT} caracteres.`;
  if (!/^https?:\/\//i.test(url)) return 'Informe um link http:// ou https://.';
  if (!isWebUrl(url)) return 'Link incompleto ou inválido. Ex.: https://exemplo.com/video';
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

/** A API recusa link sem dizer qual: marca os que não estavam salvos (os salvos ela já aceitou). */
export function flagRefusedLinks(
  errors: StageVideoErrors,
  sent: StageVideo[],
  saved: StageVideo[],
): StageVideoErrors {
  if (!/\blink\b/i.test(errors.general ?? '') || Object.keys(errors.rows).length > 0) return errors;
  const accepted = new Set(saved.map((video) => video.url));
  const anyNew = sent.some((video) => !accepted.has(video.url));
  const rows: RowErrors = {};
  sent.forEach((video, index) => {
    if (!anyNew || !accepted.has(video.url)) {
      rows[index] = { url: 'A API recusou a lista; confira este link.' };
    }
  });
  return { ...errors, rows };
}
