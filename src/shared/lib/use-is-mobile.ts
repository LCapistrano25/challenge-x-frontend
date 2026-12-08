import { useEffect, useState } from 'react';

/** Celular: o mesmo limite das tabelas que viram lista nos módulos CSS (40rem). */
export const MOBILE_QUERY = '(max-width: 40rem)';

/**
 * Diz se o viewport é de celular, para trocar a tabela por uma lista de cards.
 * Sem matchMedia (ex.: jsdom nos testes) assume desktop, mantendo a tabela.
 */
export function useIsMobile() {
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.(MOBILE_QUERY).matches === true,
  );

  useEffect(() => {
    const mql = window.matchMedia?.(MOBILE_QUERY);
    if (!mql) return;
    const onChange = () => setIsMobile(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  return isMobile;
}
