import { useId, type CSSProperties } from 'react';
import styles from './LoginArt.module.css';

const WORD = Array.from('Desafio');

/** Desenho do símbolo em public/logo.svg (viewBox 0 0 32 32), usado só para o traço de luz. */
const LOGO_PATH =
  'M14.7402 27.4015H2.80315C4.81928 26.8017 7.04763 27.835 16.0945 14.8976L8.31496 5.22827H14.7402L19.7795 11.559L25.4173 5.22827H30.8976L22.6457 14.8976L30.8976 27.4015H25.4173L19.7795 18.2991L14.7402 27.4015Z';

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

  return (
    <div className={styles.art} aria-hidden="true">
      {/* Fundo em camadas: duas luzes que derivam em velocidades diferentes dão profundidade. */}
      <span className={styles.lightBack} />
      <span className={styles.lightFront} />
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
       * Assinatura da marca ("traço de luz"): um feixe desenha o contorno do X,
       * a placa clara acende atrás dele e o símbolo oficial preenche o contorno,
       * enquanto "Desafio" é revelado letra a letra até encostar na placa.
       */}
      <div className={styles.lockup}>
        <span className={styles.halo} />
        <span className={styles.word}>
          {WORD.map((letter, index) => (
            <span key={index} className={styles.letter} style={{ '--i': index } as CSSProperties}>
              {letter}
            </span>
          ))}
        </span>
        <span className={styles.tile}>
          {/* Contorno de luz: mesmo desenho do public/logo.svg, só o traço. */}
          <svg className={styles.trace} viewBox="0 0 32 32" focusable="false">
            <path d={LOGO_PATH} pathLength={1} />
          </svg>
          {/* Símbolo oficial, nas cores originais do arquivo. */}
          <img className={styles.symbol} src="/logo.svg" alt="" width={32} height={32} />
          <span className={styles.glint} />
        </span>
      </div>
    </div>
  );
}
