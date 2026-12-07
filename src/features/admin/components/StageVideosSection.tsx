import { useEffect, useState, type FormEvent } from 'react';
import { Button, TextField, notify } from '@/shared/ui';
import type { StageVideo } from '@/shared/types/api';
import { useSetStageVideos } from '../hooks/useEvaluationSetup';
import { describeSetupError } from '../lib/errors';
import {
  STAGE_VIDEOS_LIMIT,
  STAGE_VIDEO_TITLE_LIMIT,
  STAGE_VIDEO_URL_LIMIT,
  flagRefusedLinks,
  stageVideoApiErrors,
  trimStageVideos,
  validateStageVideos,
  type StageVideoErrors,
} from '../lib/stage-videos';
import type { Stage } from '../types';
import { SetupCard } from './setup/SetupParts';
import styles from './setup/Setup.module.css';

/**
 * Vídeos de orientação da etapa, com salvamento próprio (PUT /api/admin/stages/{id}/videos): a
 * lista continua editável depois da publicação, quando o resto da etapa já está travado.
 */
export function StageVideosSection({
  stage,
  closed,
  onUnsavedChange,
}: {
  stage: Stage;
  closed: boolean;
  /** A página avisa antes de sair com vídeo não salvo. */
  onUnsavedChange: (unsaved: boolean) => void;
}) {
  const save = useSetStageVideos(stage.id);
  // null = sem alterações locais: a lista vem do servidor.
  const [draft, setDraft] = useState<StageVideo[] | null>(null);
  const [errors, setErrors] = useState<StageVideoErrors>({ rows: {} });
  const videos = draft ?? stage.videos;
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(stage.videos);
  const full = videos.length >= STAGE_VIDEOS_LIMIT;

  useEffect(() => onUnsavedChange(dirty), [dirty, onUnsavedChange]);

  function change(next: StageVideo[]) {
    setDraft(next);
    setErrors({ rows: {} });
  }

  const patch = (index: number, field: Partial<StageVideo>) =>
    change(videos.map((video, position) => (position === index ? { ...video, ...field } : video)));

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (closed || !dirty || save.isPending) return;
    const payload = trimStageVideos(videos);
    const rows = validateStageVideos(payload);
    setErrors({ rows });
    if (Object.keys(rows).length > 0) return;
    save.mutate(payload, {
      onSuccess: () => {
        setDraft(null);
        notify.success('Vídeos de orientação salvos.');
      },
      onError: (error) => {
        const found = stageVideoApiErrors(error) ?? {
          rows: {},
          general: describeSetupError(error, 'Não foi possível salvar os vídeos.'),
        };
        setErrors(flagRefusedLinks(found, payload, stage.videos));
      },
    });
  }

  return (
    <SetupCard
      as="form"
      title="Vídeos de orientação"
      subtitle="Aparecem para o aluno na etapa. Têm salvamento próprio, também com o edital publicado."
      onSubmit={handleSubmit}
      noValidate
    >
      <div className={styles.fields}>
        {videos.length === 0 && <p className={styles.cardSubtitle}>Nenhum vídeo cadastrado.</p>}
        {videos.map((video, index) => (
          <fieldset key={index} className={styles.fields} disabled={closed || save.isPending}>
            <legend className="sr-only">Vídeo {index + 1}</legend>
            <div className={styles.row}>
              <TextField
                label={`Título do vídeo ${index + 1} *`}
                maxLength={STAGE_VIDEO_TITLE_LIMIT}
                value={video.title}
                error={errors.rows[index]?.title}
                onChange={(event) => patch(index, { title: event.target.value })}
              />
              <TextField
                label={`Link do vídeo ${index + 1} *`}
                type="url"
                placeholder="https://"
                maxLength={STAGE_VIDEO_URL_LIMIT}
                value={video.url}
                error={errors.rows[index]?.url}
                onChange={(event) => patch(index, { url: event.target.value })}
              />
            </div>
            {!closed && (
              <div>
                <button
                  type="button"
                  className={styles.link}
                  onClick={() => change(videos.filter((_, position) => position !== index))}
                >
                  Remover vídeo {index + 1}
                </button>
              </div>
            )}
          </fieldset>
        ))}
        {errors.general && (
          <p role="alert" className={styles.actionsError}>
            {errors.general}
          </p>
        )}
        {!closed && (
          <>
            {full && <p className={styles.actionsHint}>Limite de {STAGE_VIDEOS_LIMIT} vídeos.</p>}
            <div className={styles.buttons}>
              <Button
                type="button"
                variant="secondary"
                disabled={full || save.isPending}
                onClick={() => change([...videos, { title: '', url: '' }])}
              >
                Adicionar vídeo
              </Button>
              <Button type="submit" loading={save.isPending} disabled={!dirty}>
                Salvar vídeos
              </Button>
            </div>
          </>
        )}
      </div>
    </SetupCard>
  );
}
