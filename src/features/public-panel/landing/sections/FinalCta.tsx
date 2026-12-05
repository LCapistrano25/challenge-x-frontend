import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { BrandMark } from '../BrandMark';
import { reveal } from '../motion';
import styles from '../Landing.module.css';

export function FinalCta() {
  return (
    <section className={styles.cta} aria-labelledby="cta-title">
      <div className={styles.ctaMark} aria-hidden="true">
        <BrandMark size={560} />
      </div>
      <div className={styles.container}>
        <motion.h2 id="cta-title" className={styles.ctaTitle} {...reveal()}>
          Conheça as soluções que nascem no Desafio X.
        </motion.h2>
        <motion.p className={styles.ctaLead} {...reveal(0.1)}>
          Explore os projetos da edição atual ou visite o acervo com os vencedores das edições
          anteriores.
        </motion.p>
        <motion.div className={styles.heroActions} {...reveal(0.2)}>
          <Link to="/projetos" className={styles.btnPrimary}>
            Explorar projetos <span aria-hidden="true">→</span>
          </Link>
          <Link to="/acervo" className={styles.btnGhost}>
            Ver acervo
          </Link>
        </motion.div>
      </div>
    </section>
  );
}
