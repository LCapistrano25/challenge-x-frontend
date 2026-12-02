import { ButtonLink } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';
import styles from './PublicContent.module.css';

export interface HelpResourcesProps {
  /**
   * PDF com as regras. A API ainda não separa regulamento e edital, então a home usa
   * PublicEdition.regulation_url. Sem URL, a linha do regulamento não aparece.
   */
  rulesUrl: string | null;
  /** Destino das dúvidas conforme o perfil; sem ele a linha não aparece. */
  faq?: { to: string; label: string };
  className?: string;
}

/** "Ajuda": regulamento e canal de dúvidas. */
export function HelpResources({ rulesUrl, faq, className }: HelpResourcesProps) {
  return (
    <section className={cn(styles.card, className)} aria-labelledby="help-title">
      <h2 id="help-title" className={styles.sectionTitle}>
        Ajuda
      </h2>
      {rulesUrl && (
        <div className={styles.helpRow}>
          <span className={styles.cardText}>Regulamento da edição</span>
          <ButtonLink
            to={rulesUrl}
            variant="secondary"
            size="large"
            target="_blank"
            rel="noopener noreferrer"
          >
            Baixar PDF
          </ButtonLink>
        </div>
      )}
      {faq && (
        <div className={styles.helpRow}>
          <span className={styles.cardText}>Dúvidas técnicas e administrativas</span>
          <ButtonLink to={faq.to} variant="secondary" size="large">
            {faq.label}
          </ButtonLink>
        </div>
      )}
    </section>
  );
}
