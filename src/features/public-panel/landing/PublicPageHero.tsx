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
}: PublicPageHeroProps) {
  const style = accent ? ({ '--accent': accent } as CSSProperties) : undefined;
  return (
    <section className={styles.pageHero} style={style}>
      <div className={styles.pageHeroMark} aria-hidden="true">
        <BrandMark size={420} />
      </div>
      <div className={styles.container}>
        {before && <motion.div {...rise(0)}>{before}</motion.div>}
        {eyebrow && (
          <motion.p className={styles.heroKicker} {...rise(0.05)}>
            {eyebrow}
          </motion.p>
        )}
        <motion.h1 className={styles.pageHeroTitle} {...rise(0.12)}>
          {title}
        </motion.h1>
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
