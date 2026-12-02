import { ButtonLink } from '@/shared/ui';
import type { EditionSummary, StageSchedule } from '@/shared/types/api';
import { editionLabel } from '../lib/edition';
import styles from './PublicContent.module.css';

export interface EditionHeroProps {
  edition: EditionSummary;
  /** PublicEdition.regulation_url — sem edital publicado, o botão de download some. */
  noticeUrl: string | null;
  description: string;
  currentStage?: StageSchedule;
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

/** Destaque da edição vigente: título da home pública, acessos e etapa atual. */
export function EditionHero({ edition, noticeUrl, description, currentStage }: EditionHeroProps) {
  return (
    <section className={`${styles.card} ${styles.hero}`} aria-labelledby="edition-hero">
      <div className={styles.heroMain}>
        <h1 id="edition-hero" className={styles.heroTitle}>
          Desafio X
        </h1>
        <p className={styles.heroEdition}>Edição {editionLabel(edition)}</p>
        <p className={styles.cardText}>{description}</p>
        <div className={styles.actions}>
          {noticeUrl && (
            <ButtonLink to={noticeUrl} size="large" target="_blank" rel="noopener noreferrer">
              Baixar edital em PDF
            </ButtonLink>
          )}
          <ButtonLink to="/projetos" variant="secondary" size="large">
            Ver projetos
          </ButtonLink>
        </div>
      </div>
      {currentStage && (
        <div className={styles.heroStage} role="group" aria-label="Etapa atual">
          <span className={styles.cardText}>Etapa atual</span>
          <strong className={styles.heroStageName}>{currentStage.name}</strong>
          <span className={styles.cardText}>até {formatDate(currentStage.ends_at)}</span>
        </div>
      )}
    </section>
  );
}
