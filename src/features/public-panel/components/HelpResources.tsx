import { ButtonLink } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';
import styles from './PublicContent.module.css';

const DocIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="20"
    height="20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M9 13h6M9 17h4" />
  </svg>
);

const ChatIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="20"
    height="20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
    <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5M12 16.5h.01" />
  </svg>
);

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
          <span className={styles.helpIcon}>
            <DocIcon />
          </span>
          <span className={styles.helpText}>
            <span className={styles.cardTitle}>Regulamento da edição</span>
            <span className={styles.cardText}>Regras, prazos e critérios em PDF.</span>
          </span>
          <ButtonLink
            to={rulesUrl}
            variant="secondary"
            size="medium"
            target="_blank"
            rel="noopener noreferrer"
          >
            Baixar PDF
          </ButtonLink>
        </div>
      )}
      {faq && (
        <div className={styles.helpRow}>
          <span className={styles.helpIcon}>
            <ChatIcon />
          </span>
          <span className={styles.helpText}>
            <span className={styles.cardTitle}>Dúvidas técnicas e administrativas</span>
            <span className={styles.cardText}>Fale com a organização do desafio.</span>
          </span>
          <ButtonLink to={faq.to} variant="secondary" size="medium">
            {faq.label}
          </ButtonLink>
        </div>
      )}
    </section>
  );
}
