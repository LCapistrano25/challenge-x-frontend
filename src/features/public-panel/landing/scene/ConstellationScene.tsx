import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { BRAND_X_PATH } from '../BrandMark';
import styles from '../Landing.module.css';

const SCALE = 0.135;
const ASSEMBLE_SECONDS = 2.4;

/**
 * Como as partículas chegam ao X.
 * - `scatter` (página inicial): partem de uma nuvem larga que ocupa toda a tela.
 * - `bloom` (login, caixa estreita): nascem num núcleo no centro do próprio X, acendem
 *   em tempos diferentes e se abrem até a forma. Nada parte de fora da caixa, então a
 *   entrada nunca revela os limites retangulares do canvas.
 */
export type SceneEntrance = 'scatter' | 'bloom';

/** No bloom, cada partícula começa até 40% do tempo depois da primeira: acende aos poucos. */
const BLOOM_MAX_DELAY = 0.4;

function gaussian() {
  // Box-Muller: núcleo denso no centro e borda que se dissolve, sem contorno.
  return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
}

/** Pontos sorteados dentro da silhueta do X do logotipo (proporcional à área de cada triângulo). */
function sampleBrandX(count: number) {
  const svg = new SVGLoader().parse(`<svg><path d="${BRAND_X_PATH}"/></svg>`);
  const shapes = svg.paths.flatMap((path) => SVGLoader.createShapes(path));
  const geometry = new THREE.ShapeGeometry(shapes);
  geometry.center();
  const pos = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const tri: THREE.Triangle[] = [];
  const total = index ? index.count : pos.count;
  for (let i = 0; i < total; i += 3) {
    const at = (k: number) => {
      const v = index ? index.getX(i + k) : i + k;
      return new THREE.Vector3(pos.getX(v) * SCALE, -pos.getY(v) * SCALE, 0);
    };
    tri.push(new THREE.Triangle(at(0), at(1), at(2)));
  }
  geometry.dispose();
  const areas = tri.map((t) => t.getArea());
  const sum = areas.reduce((a, b) => a + b, 0);
  const out = new Float32Array(count * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    let r = Math.random() * sum;
    let k = 0;
    while (k < areas.length - 1 && (r -= areas[k] ?? 0) > 0) k++;
    const t = tri[k];
    if (!t) continue;
    let a = Math.random();
    let b = Math.random();
    if (a + b > 1) {
      a = 1 - a;
      b = 1 - b;
    }
    p.copy(t.a).addScaledVector(t.b.clone().sub(t.a), a).addScaledVector(t.c.clone().sub(t.a), b);
    out.set([p.x, p.y, (Math.random() - 0.5) * 0.5], i * 3);
  }
  return out;
}

/** Textura de ponto suave (gerada na hora, sem arquivo). */
function useDotTexture() {
  return useMemo(() => {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.4, 'rgba(255,255,255,0.8)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
    return new THREE.CanvasTexture(canvas);
  }, []);
}

function buildParticles(count: number, reduce: boolean, entrance: SceneEntrance) {
  const target = sampleBrandX(count);
  const origin = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const delays = new Float32Array(count);
  const bloom = entrance === 'bloom';
  const blue = new THREE.Color('#2f8bff');
  const violet = new THREE.Color('#a855ff');
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    if (bloom) {
      // Núcleo gaussiano no centro, já levemente puxado para o destino (o X se "abre").
      origin.set(
        [
          (target[i * 3] ?? 0) * 0.12 + gaussian() * 0.3,
          (target[i * 3 + 1] ?? 0) * 0.12 + gaussian() * 0.3,
          gaussian() * 0.6,
        ],
        i * 3,
      );
      delays[i] = Math.random() * BLOOM_MAX_DELAY;
    } else {
      origin.set(
        [(Math.random() - 0.5) * 16, (Math.random() - 0.5) * 11, (Math.random() - 0.5) * 8],
        i * 3,
      );
    }
    // Neon: azul a roxo, com alguns pontos quase brancos (cintilam).
    c.copy(blue).lerp(violet, Math.random());
    if (Math.random() < 0.1) c.lerp(new THREE.Color('#ffffff'), 0.6);
    colors.set([c.r, c.g, c.b], i * 3);
    seeds[i] = Math.random() * Math.PI * 2;
  }
  const current = reduce ? target.slice() : origin.slice();
  // Cor exibida. No bloom ela leva um canal alfa (RGBA) que começa em zero e acende junto
  // com o movimento de cada partícula: escurecer só o RGB não basta, porque o canvas é
  // transparente e o alfa da textura ainda escureceria o fundo. Sem movimento, nasce acesa.
  const fades = bloom && !reduce;
  const shown = fades ? new Float32Array(count * 4) : colors.slice();
  if (fades) {
    for (let i = 0; i < count; i++) {
      shown.set([colors[i * 3] ?? 0, colors[i * 3 + 1] ?? 0, colors[i * 3 + 2] ?? 0, 0], i * 4);
    }
  }
  return { target, origin, shown, shownSize: fades ? 4 : 3, seeds, delays, current, bloom };
}

/** O X formado por milhares de ideias (partículas de luz) que se juntam. */
function ParticleX({
  count,
  reduce,
  entrance,
}: {
  count: number;
  reduce: boolean;
  entrance: SceneEntrance;
}) {
  const texture = useDotTexture();
  const ref = useRef<THREE.Points>(null);
  const pointer = useRef(new THREE.Vector2(99, 99));
  // Reaproveitados a cada quadro para levar o cursor ao espaço local do X.
  const probe = useMemo(
    () => ({
      raycaster: new THREE.Raycaster(),
      ndc: new THREE.Vector2(),
      inverse: new THREE.Matrix4(),
      ray: new THREE.Ray(),
      plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 0),
      hit: new THREE.Vector3(),
    }),
    [],
  );
  const start = useRef<number | null>(null);
  const mouse = useRef({ x: 0, y: 0, active: false });
  const canvas = useThree((state) => state.gl.domElement);

  // O texto do hero fica por cima do canvas: lemos o cursor na janela, relativo ao canvas.
  useEffect(() => {
    const move = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      const x = ((event.clientX - box.left) / box.width) * 2 - 1;
      const y = -(((event.clientY - box.top) / box.height) * 2 - 1);
      mouse.current = { x, y, active: Math.abs(x) <= 1 && Math.abs(y) <= 1 };
    };
    const leave = () => {
      mouse.current = { x: 0, y: 0, active: false };
    };
    window.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', leave);
    };
  }, [canvas]);

  const data = useMemo(() => buildParticles(count, reduce, entrance), [count, reduce, entrance]);
  // Depois que todas acenderam, a cor não muda mais: o laço deixa de reescrevê-la.
  const lit = useRef(!data.bloom || reduce);

  useFrame((state, delta) => {
    const points = ref.current;
    if (!points) return;
    const t = state.clock.elapsedTime;
    if (start.current === null) start.current = t;
    const raw = Math.min((t - start.current) / ASSEMBLE_SECONDS, 1);

    // Cursor no plano do X (z = 0) para dispersar as partículas próximas.
    const { viewport } = state;
    const m = mouse.current;
    // O X é deslocado, escalado e girado: o raio do cursor vai para o espaço local dele
    // e cruza o plano z = 0 de lá, para o efeito cair exatamente sob o mouse.
    pointer.current.set(99, 99);
    if (m.active) {
      probe.ndc.set(m.x, m.y);
      probe.raycaster.setFromCamera(probe.ndc, state.camera);
      points.updateMatrixWorld();
      probe.inverse.copy(points.matrixWorld).invert();
      probe.ray.copy(probe.raycaster.ray).applyMatrix4(probe.inverse);
      if (probe.ray.intersectPlane(probe.plane, probe.hit)) {
        pointer.current.set(probe.hit.x, probe.hit.y);
      }
    }

    const { target, origin, seeds, delays } = data;
    const attr = points.geometry.getAttribute('position');
    const current = attr.array as Float32Array;
    // Como as posições: a cor exibida é escrita no atributo da geometria, não em `data`.
    const tint = points.geometry.getAttribute('color');
    const shown = tint.array as Float32Array;
    const fading = !lit.current;
    const span = data.bloom ? 1 - BLOOM_MAX_DELAY : 1;
    const k = 1 - Math.exp(-delta * 6);
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      const tx = target[j] ?? 0;
      const ty = target[j + 1] ?? 0;
      const tz = target[j + 2] ?? 0;
      const s = seeds[i] ?? 0;
      // Progresso próprio de cada partícula (no scatter, o mesmo para todas).
      const local = Math.min(Math.max((raw - (delays[i] ?? 0)) / span, 0), 1);
      const p = 1 - Math.pow(1 - local, 3);
      if (fading) {
        // Acende no primeiro terço do trajeto (smoothstep): sem estouro de brilho.
        const f = Math.min(local / 0.35, 1);
        const glow = f * f * (3 - 2 * f);
        shown[i * 4 + 3] = glow;
      }
      let x = (origin[j] ?? 0) + (tx - (origin[j] ?? 0)) * p + Math.sin(t * 0.8 + s) * 0.025;
      let y =
        (origin[j + 1] ?? 0) + (ty - (origin[j + 1] ?? 0)) * p + Math.cos(t * 0.9 + s) * 0.025;
      let z = (origin[j + 2] ?? 0) + (tz - (origin[j + 2] ?? 0)) * p;
      const dx = x - pointer.current.x;
      const dy = y - pointer.current.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.8 && p > 0.9) {
        const push = (0.8 - d) * 0.7;
        x += (dx / (d || 1)) * push;
        y += (dy / (d || 1)) * push;
        z += push * 0.6;
      }
      current[j] = (current[j] ?? 0) + (x - (current[j] ?? 0)) * (reduce ? 1 : k);
      current[j + 1] = (current[j + 1] ?? 0) + (y - (current[j + 1] ?? 0)) * (reduce ? 1 : k);
      current[j + 2] = (current[j + 2] ?? 0) + (z - (current[j + 2] ?? 0)) * (reduce ? 1 : k);
    }
    attr.needsUpdate = true;
    if (fading) {
      tint.needsUpdate = true;
      if (raw >= 1) lit.current = true;
    }
    // Responsivo: o X (~3,8 un. de largura) cabe na área visível com folga.
    points.scale.setScalar(Math.min(1, viewport.width / 5.2, viewport.height / 4.8));
    // Tela larga: o X fica à direita (o texto ocupa a esquerda); estreita: centralizado.
    const wide = viewport.width / viewport.height > 1.15;
    points.position.x = wide ? viewport.width * 0.24 : 0;
    const targetY = (m.active ? m.x : 0) * 0.35 + Math.sin(t * 0.3) * 0.25;
    points.rotation.y = THREE.MathUtils.damp(points.rotation.y, targetY, 3, delta);
    points.rotation.x = THREE.MathUtils.damp(
      points.rotation.x,
      (m.active ? m.y : 0) * -0.2,
      3,
      delta,
    );
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data.current, 3]} />
        <bufferAttribute attach="attributes-color" args={[data.shown, data.shownSize]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.11}
        map={texture}
        vertexColors
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
      />
    </points>
  );
}

export default function ConstellationScene({
  entrance = 'scatter',
}: {
  /** Padrão `scatter`, o da página inicial; o login usa `bloom`. */
  entrance?: SceneEntrance;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [ready, setReady] = useState(false);
  const reduce = useMemo(
    () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
    [],
  );
  const lowPower = useMemo(() => window.innerWidth < 768, []);

  // Fora da tela, a cena para de renderizar (economiza bateria e GPU).
  useEffect(() => {
    const node = container.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry?.isIntersecting ?? true),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={container} className={styles.scene} data-ready={ready || undefined}>
      <Canvas
        dpr={lowPower ? [1, 1.5] : [1, 2]}
        camera={{ position: [0, 0, 8], fov: 38 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        frameloop={reduce ? 'demand' : visible ? 'always' : 'never'}
        onCreated={() => setReady(true)}
      >
        <ParticleX count={lowPower ? 1800 : 4200} reduce={reduce} entrance={entrance} />
      </Canvas>
    </div>
  );
}
