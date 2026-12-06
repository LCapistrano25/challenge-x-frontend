import { useEffect, useRef } from 'react';
import { BRAND_X_PATH } from '@/features/public-panel';

type Particle = { x: number; y: number; hue: number; seed: number; drift: number };

const COUNT = 520;

/** Sorteia pontos dentro do X do logotipo (viewBox 32×32), em coordenadas 0..1. */
function sampleX(count: number): Particle[] {
  const path = new Path2D(BRAND_X_PATH);
  const probe = document.createElement('canvas').getContext('2d');
  const out: Particle[] = [];
  let guard = 0;
  while (out.length < count && guard++ < count * 40) {
    const x = 2 + Math.random() * 29;
    const y = 4.5 + Math.random() * 23.5;
    if (probe && !probe.isPointInPath(path, x, y)) continue;
    out.push({
      x: (x - 2) / 29,
      y: (y - 4.5) / 23.5,
      hue: 220 + Math.random() * 60,
      seed: Math.random() * Math.PI * 2,
      drift: 0.4 + Math.random() * 0.8,
    });
  }
  return out;
}

/**
 * Partículas neon do X da marca no canto do cabeçalho (tema imersivo).
 * Canvas 2D leve: pausa com a aba oculta e fica parado com movimento reduzido.
 */
export function HeaderParticles() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    // Sem Canvas/ResizeObserver (ex.: jsdom), o cabeçalho segue só com o degradê.
    if (typeof Path2D === 'undefined' || typeof ResizeObserver === 'undefined') return;
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const particles = sampleX(COUNT);
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let frame = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (time: number) => {
      ctx.clearRect(0, 0, width, height);
      // O X ocupa ~1,6× a altura do cabeçalho e "vaza" pelas bordas, como recorte de um X maior.
      const size = height * 1.6;
      const left = width - size * 0.92;
      const top = (height - size) / 2;
      ctx.globalCompositeOperation = 'lighter';
      for (const p of particles) {
        const t = time / 1000;
        const twinkle = reduce ? 0.7 : 0.5 + 0.5 * Math.sin(t * p.drift * 1.6 + p.seed * 9);
        const x = left + p.x * size + (reduce ? 0 : Math.sin(t * p.drift + p.seed) * 1.2);
        const y = top + p.y * size + (reduce ? 0 : Math.cos(t * p.drift + p.seed) * 1.2);
        ctx.fillStyle = `hsla(${p.hue}, 100%, ${62 + twinkle * 22}%, ${0.25 + twinkle * 0.6})`;
        ctx.beginPath();
        ctx.arc(x, y, 0.7 + twinkle * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const loop = (time: number) => {
      draw(time);
      frame = requestAnimationFrame(loop);
    };

    const start = () => {
      cancelAnimationFrame(frame);
      if (reduce) draw(0);
      else if (!document.hidden) frame = requestAnimationFrame(loop);
    };

    resize();
    start();
    const observer = new ResizeObserver(() => {
      resize();
      if (reduce) draw(0);
    });
    observer.observe(canvas);
    document.addEventListener('visibilitychange', start);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange', start);
    };
  }, []);

  return <canvas ref={ref} className="app-header__particles" aria-hidden="true" />;
}
