import { motion } from 'motion/react';
import type { CSSProperties } from 'react';
import { CATEGORIES, KEY_FIGURES, OBJECTIVES, OFFICIAL_SDGS, SKILLS } from '../content';
import { reveal } from '../motion';
import styles from '../Landing.module.css';

export function AboutSection() {
  return (
    <section id="sobre" className={styles.about} aria-labelledby="about-title">
      <div className={styles.container}>
        <div className={styles.aboutHead}>
          <motion.p className={styles.eyebrow} {...reveal()}>
            Sobre o Desafio X
          </motion.p>
          <motion.h2 id="about-title" className={styles.statement} {...reveal(0.1)}>
            Uma iniciativa do UniCatólica para preparar estudantes para os desafios do século XXI —{' '}
            <span>resolvendo problemas reais da sociedade.</span>
          </motion.h2>
        </div>

        <div className={styles.aboutGrid}>
          <motion.div className={styles.aboutText} {...reveal(0.1)}>
            <p>
              O Desafio X apoia o ensino, a pesquisa e a extensão. Equipes de acadêmicos partem de
              desafios propostos pelos cursos, ligados às ODS da ONU, e desenvolvem uma solução
              tangível: o projeto final não é um artigo, é algo prático, original e relevante.
            </p>
            <h3 className={styles.miniTitle}>Objetivos</h3>
            <ol className={styles.objectives}>
              {OBJECTIVES.map((objective) => (
                <li key={objective}>{objective}</li>
              ))}
            </ol>
          </motion.div>

          <motion.dl className={styles.figures} {...reveal(0.2)}>
            {KEY_FIGURES.map((figure) => (
              <div key={figure.label} className={styles.figure}>
                <dt>{figure.label}</dt>
                <dd>{figure.value}</dd>
              </div>
            ))}
          </motion.dl>
        </div>

        <motion.div className={styles.sdgBand} {...reveal()}>
          <h3 className={styles.miniTitle}>As 5 ODS desta competição</h3>
          <ul className={styles.sdgList} aria-label="ODS do edital">
            {OFFICIAL_SDGS.map((sdg) => (
              <li key={sdg.number} style={{ '--sdg': sdg.color } as CSSProperties}>
                <span className={styles.sdgNumber}>{String(sdg.number).padStart(2, '0')}</span>
                <span className={styles.sdgTitle}>{sdg.title}</span>
              </li>
            ))}
          </ul>
        </motion.div>

        <div className={styles.aboutFoot}>
          <motion.div {...reveal()}>
            <h3 className={styles.miniTitle}>Categorias de projeto</h3>
            <ul className={styles.categories}>
              {CATEGORIES.map((category, index) => (
                <li key={category.name}>
                  <span className={styles.categoryLetter} aria-hidden="true">
                    {index === 0 ? 'A' : 'B'}
                  </span>
                  <strong>{category.name}</strong>
                </li>
              ))}
            </ul>
          </motion.div>
          <motion.div {...reveal(0.1)}>
            <h3 className={styles.miniTitle}>Competências que o desafio estimula</h3>
            <ul className={styles.skills}>
              {SKILLS.map((skill) => (
                <li key={skill}>{skill}</li>
              ))}
            </ul>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
