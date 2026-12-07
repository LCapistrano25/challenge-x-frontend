import { useFinalFeedback } from '../hooks/useProjectScores';
import styles from './StudentScores.module.css';

/**
 * Parecer final da banca (RF43). A API decide o que cada perfil vê: a equipe recebe a lista vazia
 * antes da homologação e sem nome; o admin recebe com o nome. Lista vazia ou erro: nada na tela.
 */
export function FinalFeedbackSection({ projectId }: { projectId: number }) {
  const { data = [] } = useFinalFeedback(projectId);
  if (data.length === 0) return null;
  return (
    <section className={styles.card} aria-labelledby="final-feedback-title">
      <h2 id="final-feedback-title" className={styles.h3}>
        Parecer final da banca
      </h2>
      {data.map((entry, index) => (
        <div key={index} className={styles.feedback}>
          {entry.reviewer_name && <p className={styles.feedbackTitle}>{entry.reviewer_name}</p>}
          <p className={styles.text}>{entry.comment}</p>
        </div>
      ))}
    </section>
  );
}
