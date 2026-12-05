import { useId, useLayoutEffect, useRef, type CSSProperties } from 'react';
import styles from './LoginArt.module.css';

const WORD = Array.from('Desafio');

/**
 * Fagulhas da explosão: ângulo, alcance, atraso e formato fixos (sem aleatório
 * no render). Ângulos com passo irregular, alcances e atrasos alternados evitam
 * um "relógio" perfeito; um terço são pontos de luz em vez de traços.
 */
const SPARKS = Array.from({ length: 18 }, (_, i) => ({
  angle: i * 20 + ((i * 37) % 11) - 5,
  reach: 2.3 + ((i * 7) % 5) * 0.32,
  delay: ((i * 5) % 4) * 25,
  dot: i % 3 === 0,
}));

/**
 * Painel decorativo ao lado do cartão de login: faixas de luz azul fluindo sobre
 * o azul-marinho da marca e, ao abrir a tela, a assinatura "Desafio [símbolo]"
 * revelada como uma vinheta curta. A marca repete o cabeçalho e não traz ações
 * nem informação nova, por isso o painel fica fora da árvore de acessibilidade.
 */
export function LoginArt() {
  const id = useId();
  const ribbon = `${id}-ribbon`;
  const ribbonSoft = `${id}-ribbon-soft`;
  const blur = `${id}-blur`;
  const glow = `${id}-glow`;
  const lockupRef = useRef<HTMLDivElement>(null);
  const tileRef = useRef<HTMLSpanElement>(null);

  // Distância do lugar final da placa até o centro do painel: o X nasce no centro
  // e "volta" para o lado da palavra. offsetLeft ignora transform, então medir
  // durante a animação é seguro; mede de novo quando a fonte da marca carrega.
  useLayoutEffect(() => {
    const measure = () => {
      const lockup = lockupRef.current;
      const tile = tileRef.current;
      if (!lockup || !tile) return;
      const dx = lockup.clientWidth / 2 - (tile.offsetLeft + tile.offsetWidth / 2);
      lockup.style.setProperty('--dx', `${dx}px`);
    };
    measure();
    void document.fonts?.ready.then(measure);
  }, []);

  return (
    <div className={styles.art} aria-hidden="true">
      {/* Fundo em camadas: duas luzes que derivam em velocidades diferentes dão profundidade. */}
      <span className={styles.lightBack} />
      <span className={styles.lightFront} />
      {/* X grande ao fundo: o símbolo oficial, apagado, dando profundidade atrás das faixas. */}
      <img className={styles.backdropMark} src="/logo.svg" alt="" width={32} height={32} />
      <svg
        className={styles.svg}
        viewBox="0 0 400 600"
        preserveAspectRatio="xMidYMid slice"
        focusable="false"
      >
        <defs>
          <linearGradient id={ribbon} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--art-light)" />
            <stop offset="45%" stopColor="var(--art-primary)" />
            <stop offset="100%" stopColor="var(--art-deep)" />
          </linearGradient>
          <linearGradient id={ribbonSoft} x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--art-primary)" />
            <stop offset="100%" stopColor="var(--art-light)" />
          </linearGradient>
          <radialGradient id={glow} cx="75%" cy="88%" r="55%">
            <stop offset="0%" stopColor="var(--art-primary)" stopOpacity="0.7" />
            <stop offset="100%" stopColor="var(--art-primary)" stopOpacity="0" />
          </radialGradient>
          <filter id={blur} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
        </defs>

        <rect width="400" height="600" fill={`url(#${glow})`} />

        <g className={styles.flow} filter={`url(#${blur})`}>
          {/* Faixa escura larga ao fundo: dá profundidade às faixas claras. */}
          <path
            d="M180 -40 C 120 140, 300 220, 210 360 S 120 520, 220 660"
            stroke="var(--art-deep)"
            strokeWidth="90"
            fill="none"
            strokeLinecap="round"
            opacity="0.85"
          />
          <path
            d="M60 -20 C 20 120, 190 160, 150 300 S 40 470, 120 620"
            stroke={`url(#${ribbon})`}
            strokeWidth="46"
            fill="none"
            strokeLinecap="round"
            opacity="0.9"
          />
          <path
            d="M250 -30 C 330 90, 180 210, 260 320 S 420 450, 300 640"
            stroke={`url(#${ribbonSoft})`}
            strokeWidth="64"
            fill="none"
            strokeLinecap="round"
            opacity="0.75"
          />
          <path
            d="M360 40 C 300 160, 420 260, 350 380 S 230 520, 330 640"
            stroke={`url(#${ribbon})`}
            strokeWidth="28"
            fill="none"
            strokeLinecap="round"
            opacity="0.6"
          />
        </g>

        {/* Filetes finos e nítidos por cima: o "brilho" das faixas. */}
        <g className={styles.highlights} fill="none" strokeLinecap="round">
          <path d="M66 -20 C 26 120, 196 160, 156 300 S 46 470, 126 620" strokeWidth="3" />
          <path d="M262 -30 C 342 90, 192 210, 272 320 S 432 450, 312 640" strokeWidth="2" />
        </g>
      </svg>
      {/* Acabamento: grão fino e vinheta que escurece as bordas e assenta a marca no centro. */}
      <span className={styles.grain} />
      <span className={styles.vignette} />

      {/*
       * Introdução da marca: o símbolo oficial surge grande no centro, explode em
       * fagulhas de luz azul e volta para o lado de "Desafio", que surge letra a letra.
       */}
      <div ref={lockupRef} className={styles.lockup}>
        <span className={styles.halo} />
        <span className={styles.burst}>
          <span className={styles.ring} />
          {SPARKS.map((spark, index) => (
            <span
              key={index}
              className={spark.dot ? `${styles.spark} ${styles.sparkDot}` : styles.spark}
              style={
                {
                  '--a': `${spark.angle}deg`,
                  '--d': `${spark.reach}em`,
                  '--delay': `${spark.delay}ms`,
                } as CSSProperties
              }
            />
          ))}
        </span>
        <span className={styles.word}>
          {WORD.map((letter, index) => (
            <span key={index} className={styles.letter} style={{ '--i': index } as CSSProperties}>
              {letter}
            </span>
          ))}
        </span>
        <span ref={tileRef} className={styles.tile}>
          {/* Símbolo oficial, nas cores originais do arquivo. */}
          <img className={styles.symbol} src="/logo.svg" alt="" width={32} height={32} />
          <span className={styles.glint} />
        </span>
      </div>
    </div>
  );
}
