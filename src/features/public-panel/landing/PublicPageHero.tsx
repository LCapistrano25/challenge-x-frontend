import { motion } from 'motion/react';
import type { CSSProperties, ReactNode } from 'react';
import { BrandMark } from './BrandMark';
import { EASE } from './motion';
import styles from './Landing.module.css';

interface PublicPageHeroProps {
  eyebrow?: ReactNode;
  title: ReactNode;
  lead?: ReactNode;
  /** Acima do título (ex.: "Voltar"). */
  before?: ReactNode;
  /** Abaixo do texto (ex.: números, selos). */
  children?: ReactNode;
  /** Cor de destaque (ex.: a cor da ODS do projeto). */
  accent?: string;
  /**
   * "site": abaixo da navbar do Painel Público (o título é o h1 da página).
   * "app": dentro das áreas logadas, mais compacta; o h1 já está no cabeçalho do layout.
   */
  variant?: 'site' | 'app';
  /** Conteúdo mais largo (ex.: vitrine), alinhado com a grade de cards abaixo. */
  wide?: boolean;
}

const rise = (delay: number) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, delay, ease: EASE },
});

/** Faixa escura de abertura das páginas internas do Painel Público (mesma linguagem do hero). */
export function PublicPageHero({
  eyebrow,
  title,
  lead,
  before,
  children,
  accent,
  variant = 'site',
  wide = false,
}: PublicPageHeroProps) {
  const style = accent ? ({ '--accent': accent } as CSSProperties) : undefined;
  const app = variant === 'app';
  const Title = app ? motion.h2 : motion.h1;
  return (
    <section
      className={
        app ? `${styles.heroScope} ${styles.pageHero} ${styles.pageHeroApp}` : styles.pageHero
      }
      style={style}
    >
      <div className={styles.pageHeroMark} aria-hidden="true">
        <BrandMark size={420} />
      </div>
      <div className={wide ? `${styles.container} ${styles.containerWide}` : styles.container}>
        {before && <motion.div {...rise(0)}>{before}</motion.div>}
        {eyebrow && (
          <motion.p className={styles.heroKicker} {...rise(0.05)}>
            {eyebrow}
          </motion.p>
        )}
        <Title className={styles.pageHeroTitle} {...rise(0.12)}>
          {title}
        </Title>
        {lead && (
          <motion.p className={styles.pageHeroLead} {...rise(0.2)}>
            {lead}
          </motion.p>
        )}
        {children && (
          <motion.div className={styles.pageHeroExtra} {...rise(0.28)}>
            {children}
          </motion.div>
        )}
      </div>
    </section>
  );
}
