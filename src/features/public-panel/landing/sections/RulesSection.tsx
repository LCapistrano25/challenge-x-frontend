import { motion } from 'motion/react';
import { CRITERIA, PARTICIPATION_RULES, RECOGNITION } from '../content';
import { reveal } from '../motion';
import styles from '../Landing.module.css';

export function RulesSection({ regulationUrl }: { regulationUrl: string | null }) {
  return (
    <section id="regulamento" className={styles.rules} aria-labelledby="rules-title">
      <div className={styles.container}>
        <div className={styles.rulesGrid}>
          <div className={styles.rulesIntro}>
            <motion.p className={styles.eyebrow} {...reveal()}>
              Regulamento e participação
            </motion.p>
            <motion.h2 id="rules-title" className={styles.sectionTitle} {...reveal(0.1)}>
              Regras claras, avaliação transparente.
            </motion.h2>
            <motion.p className={styles.sectionLead} {...reveal(0.2)}>
              O edital oficial reúne requisitos, cronograma, critérios e premiação. Consulte e baixe
              sem precisar de login.
            </motion.p>
            <motion.div {...reveal(0.3)}>
              {regulationUrl ? (
                <a
                  href={regulationUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={styles.btnPrimaryDark}
                >
                  Baixar edital (PDF) <span aria-hidden="true">↓</span>
                </a>
              ) : (
                <p className={styles.muted}>O edital da edição ainda não foi publicado.</p>
              )}
            </motion.div>

            <motion.ul className={styles.recognition} {...reveal(0.2)}>
              {RECOGNITION.map((item) => (
                <li key={item.label}>
                  <strong>{item.value}</strong>
                  <span>{item.label}</span>
                </li>
              ))}
            </motion.ul>
          </div>

          <div className={styles.rulesBody}>
            <motion.div className={styles.panel} {...reveal()}>
              <h3 className={styles.panelTitle}>Quem pode participar</h3>
              <ul className={styles.checkList}>
                {PARTICIPATION_RULES.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </motion.div>

            <motion.div className={styles.panel} {...reveal(0.1)}>
              <h3 className={styles.panelTitle}>Critérios de avaliação</h3>
              <p className={styles.panelNote}>
                Cada critério recebe de 0 a 10 na rubrica oficial. Em caso de empate, valem a
                observância às regras e a clareza dos resultados.
              </p>
              <ol className={styles.criteria}>
                {CRITERIA.map((criterion) => (
                  <li key={criterion}>{criterion}</li>
                ))}
              </ol>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
