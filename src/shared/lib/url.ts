/** Só `http` e `https` valem como link; `javascript:` e texto solto não. */
export function isValidUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}
