import { AxiosError, type AxiosResponse } from 'axios';
import { stageVideoApiErrors, validateStageVideos } from './stage-videos';

const apiError = (details: unknown) =>
  new AxiosError('400', undefined, undefined, undefined, {
    status: 400,
    data: { error: { code: 'validation_error', message: 'Dados inválidos.', details } },
  } as AxiosResponse);

describe('validateStageVideos', () => {
  it('aceita http e https, também em maiúsculas, e recusa o resto', () => {
    const rows = validateStageVideos(
      ['http://x.com', 'HTTPS://x.com', 'javascript:alert(1)', 'ftp://x', 'https://'].map(
        (url) => ({ title: 'Vídeo', url }),
      ),
    );
    expect(Object.keys(rows)).toEqual(['2', '3', '4']);
  });

  it('limita título e link', () => {
    const rows = validateStageVideos([
      { title: 't'.repeat(151), url: `https://x.com/${'a'.repeat(500)}` },
    ]);
    expect(rows[0]).toEqual({ title: 'Use até 150 caracteres.', url: 'Use até 500 caracteres.' });
  });
});

describe('stageVideoApiErrors', () => {
  it('lê o objeto por índice, com campo extra no aviso geral', () => {
    expect(
      stageVideoApiErrors(apiError({ videos: { '1': { title: ['Em branco.'], x: ['Extra.'] } } })),
    ).toEqual({ rows: { 1: { title: 'Em branco.' } }, general: 'Vídeo 2, x: Extra.' });
  });

  it('sem details.videos, devolve null', () => {
    expect(stageVideoApiErrors(apiError(null))).toBeNull();
    expect(stageVideoApiErrors(new Error('rede'))).toBeNull();
  });
});
