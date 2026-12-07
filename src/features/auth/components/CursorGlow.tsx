import { useEffect, useRef, useState, type RefObject } from 'react';
import styles from './CursorGlow.module.css';

type CursorGlowProps = {
  /** Área onde o brilho some (o cartão de login). */
  excludeRef: RefObject<HTMLElement | null>;
};

/** Quanto o brilho anda em direção ao cursor a cada quadro (0–1): menor = mais atraso. */
const FOLLOW = 0.12;

/** Só com mouse e sem pedido de movimento reduzido. */
function canUseGlow() {
  if (typeof window.matchMedia !== 'function') return false;
  return (
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Brilho azul que segue o cursor, com leve atraso, no fundo da tela de login.
 * Decorativo: some sobre o cartão, fica fora da árvore de acessibilidade e não
 * recebe cliques. Em telas de toque ou com movimento reduzido, não é renderizado.
 */
export function CursorGlow({ excludeRef }: CursorGlowProps) {
  const [enabled] = useState(canUseGlow);
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const glow = glowRef.current;
    if (!enabled || !glow) return;

    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    let frame = 0;
    let started = false;

    function render() {
      current.x += (target.x - current.x) * FOLLOW;
      current.y += (target.y - current.y) * FOLLOW;
      glow!.style.transform = `translate3d(${current.x}px, ${current.y}px, 0)`;
      const settled = Math.abs(target.x - current.x) < 0.5 && Math.abs(target.y - current.y) < 0.5;
      frame = settled ? 0 : requestAnimationFrame(render);
    }

    function handleMove(event: PointerEvent) {
      if (event.pointerType !== 'mouse') return;
      target.x = event.clientX;
      target.y = event.clientY;
      if (!started) {
        // Primeiro movimento: nasce no cursor, sem deslizar do canto da tela.
        current.x = target.x;
        current.y = target.y;
        started = true;
      }
      const overCard = excludeRef.current?.contains(event.target as Node) ?? false;
      glow!.dataset.visible = String(!overCard);
      if (!frame) frame = requestAnimationFrame(render);
    }

    function hide() {
      glow!.dataset.visible = 'false';
    }

    window.addEventListener('pointermove', handleMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', hide);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      document.documentElement.removeEventListener('pointerleave', hide);
      cancelAnimationFrame(frame);
    };
  }, [enabled, excludeRef]);

  if (!enabled) return null;
  return <div ref={glowRef} className={styles.glow} data-visible="false" aria-hidden="true" />;
}
