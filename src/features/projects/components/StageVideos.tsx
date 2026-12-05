import { useId } from 'react';
import type { StageVideo } from '@/shared/types/api';
import styles from './TeamProject.module.css';

/** "Orientações": os vídeos da etapa em outra aba, sem player. Sem vídeo, nada aparece. */
export function StageVideos({ videos }: { videos: StageVideo[] }) {
  const titleId = useId();
  // O link vem da API: só http e https viram href.
  const safe = videos.filter((video) => /^https?:\/\//i.test(video.url));
  if (safe.length === 0) return null;
  return (
    <section aria-labelledby={titleId} className={styles.fact}>
      <h3 id={titleId} className={styles.h3}>
        Orientações
      </h3>
      <ul className={styles.videoList}>
        {safe.map((video, index) => (
          <li key={index}>
            <a href={video.url} target="_blank" rel="noopener noreferrer">
              {video.title}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
