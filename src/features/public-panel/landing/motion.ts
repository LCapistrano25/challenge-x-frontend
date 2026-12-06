/** Curva de saída suave usada em todas as entradas da landing. */
export const EASE = [0.22, 1, 0.36, 1] as const;

/** Entrada ao rolar: sobe e aparece uma vez, quando 20% do bloco está visível. */
export const reveal = (delay = 0) => ({
  initial: { opacity: 0, y: 32 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.8, delay, ease: EASE },
});
