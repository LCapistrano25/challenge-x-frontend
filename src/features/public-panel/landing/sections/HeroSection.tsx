import { motion } from 'motion/react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { editionLabel } from '../../lib/edition';
import type { PublicEdition } from '../../types';
import { BrandMark } from '../BrandMark';
import { EASE } from '../motion';
import styles from '../Landing.module.css';

// Three.js fica num chunk próprio: só baixa no navegador com WebGL, depois do primeiro paint.
const ConstellationScene = lazy(() => import('../scene/ConstellationScene'));

function supportsWebGL() {
  if (typeof window.WebGLRenderingContext === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

const rise = (delay: number) => ({
  initial: { opacity: 0, y: 28 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.9, delay, ease: EASE },
});

interface HeroProps {
  edition: PublicEdition | null;
  loading: boolean;
}

export function HeroSection({ edition, loading }: HeroProps) {
  const [scene, setScene] = useState(false);

  useEffect(() => {
    if (!supportsWebGL()) return;
    const id = window.setTimeout(() => setScene(true), 120);
    return () => window.clearTimeout(id);
  }, []);

  const current = edition?.stages.find((stage) => stage.phase_status === 'OPEN');

  return (
    <section id="inicio" className={styles.hero} aria-labelledby="hero-title">
      <div className={styles.heroArt} aria-hidden="true">
        <div className={styles.heroGlow} />
        <div className={styles.heroFallback}>
          <BrandMark size={320} />
        </div>
        {scene && (
          <Suspense fallback={null}>
            <ConstellationScene />
          </Suspense>
        )}
      </div>

      <div className={styles.heroCopy}>
        <motion.p className={styles.heroKicker} {...rise(0.05)}>
          {edition
            ? `Desafio X · Edição ${editionLabel(edition.edition)}`
            : 'Desafio X · UniCatólica'}
        </motion.p>

        <motion.h1 id="hero-title" className={styles.heroTitle} {...rise(0.15)}>
          Ideias que viram soluções para <span className={styles.heroAccent}>o mundo real.</span>
        </motion.h1>

        <motion.p className={styles.heroLead} {...rise(0.3)}>
          No Desafio X, equipes de acadêmicos do UniCatólica transformam desafios ligados aos
          Objetivos de Desenvolvimento Sustentável em protótipos, processos e ferramentas — da ideia
          ao pitch.
        </motion.p>

        <motion.div className={styles.heroActions} {...rise(0.45)}>
          <Link to="/projetos" className={styles.btnPrimary}>
            Explorar projetos <span aria-hidden="true">→</span>
          </Link>
          <a href="#como-funciona" className={styles.btnGhost}>
            Como funciona
          </a>
        </motion.div>

        {!loading && current && (
          <motion.div
            role="group"
            aria-label="Etapa atual"
            className={styles.heroStage}
            {...rise(0.6)}
          >
            <span className={styles.pulse} aria-hidden="true" />
            <span>
              Agora: <strong>{current.name}</strong>
            </span>
          </motion.div>
        )}
      </div>

      {/* Marcações discretas nas laterais (só no desktop). */}
      <div className={styles.heroMarks} aria-hidden="true">
        <p className={styles.heroMark}>
          Desafio X<br />
          {edition ? editionLabel(edition.edition) : 'UniCatólica'}
        </p>
        <p className={styles.heroMark}>
          Inovação
          <br />
          Colaboração
          <br />
          Impacto
        </p>
      </div>

      <a href="#sobre" className={styles.scrollCue} aria-label="Rolar para Sobre o Desafio X">
        <span />
      </a>
    </section>
  );
}
