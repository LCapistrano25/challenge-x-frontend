import { vi } from 'vitest';

/**
 * Troca o window.matchMedia por um que responde `matches` a qualquer media query (ex.: simular o
 * celular). `change` muda o valor e avisa os ouvintes, como o navegador ao redimensionar.
 * Desfazer com `vi.unstubAllGlobals()`.
 */
export function stubMatchMedia(matches: boolean) {
  const listeners = new Set<() => void>();
  const mql = {
    get matches() {
      return matches;
    },
    media: '',
    onchange: null,
    addEventListener: vi.fn((_: string, listener: () => void) => listeners.add(listener)),
    removeEventListener: vi.fn((_: string, listener: () => void) => listeners.delete(listener)),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  };
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => mql),
  );
  return {
    mql,
    change(next: boolean) {
      matches = next;
      listeners.forEach((listener) => listener());
    },
  };
}
