import { Suspense, useEffect, useState } from 'react';
import { BrandMark, ConstellationScene, supportsWebGL } from '@/features/public-panel';
import styles from './NightBackdrop.module.css';

/**
 * Só movimento reduzido fica com o X estático. Em coluna única a cena também roda, numa caixa
 * pequena no alto (NightBackdrop.module.css), para a marca animada não sumir no celular.
 */
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

function shouldRunScene() {
  return supportsWebGL() && !window.matchMedia?.(REDUCED_MOTION).matches;
}

/**
 * Fundo noite do login: brilho e X estático sempre; a cena de partículas entra depois
 * do primeiro paint, só quando faz sentido, e nunca atrasa nem bloqueia o formulário.
 */
export function NightBackdrop() {
  const [scene, setScene] = useState(false);

  useEffect(() => {
    if (!shouldRunScene()) return;
    const id = window.setTimeout(() => setScene(true), 120);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div className={styles.backdrop} aria-hidden="true">
      <div className={styles.glow} />
      {/* Metade livre do login: a cena e o X estático dividem a mesma caixa. */}
      <div className={styles.art}>
        <div className={styles.mark}>
          <BrandMark size={320} />
        </div>
        {scene && (
          <Suspense fallback={null}>
            {/* Bloom: as partículas nascem no centro do X e acendem aos poucos, sem revelar a caixa. */}
            <ConstellationScene entrance="bloom" />
          </Suspense>
        )}
      </div>
    </div>
  );
}
