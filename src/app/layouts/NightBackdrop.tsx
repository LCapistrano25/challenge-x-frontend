import { Suspense, useEffect, useState } from 'react';
import { BrandMark, ConstellationScene, supportsWebGL } from '@/features/public-panel';
import styles from './NightBackdrop.module.css';

/** Coluna única (celular, tablet) e movimento reduzido ficam com o X estático: poupa bateria e dados e não cobre o texto. */
const STATIC_ONLY = ['(prefers-reduced-motion: reduce)', '(max-width: 56rem)'];

function shouldRunScene() {
  return supportsWebGL() && !STATIC_ONLY.some((query) => window.matchMedia?.(query).matches);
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
            <ConstellationScene />
          </Suspense>
        )}
      </div>
    </div>
  );
}
