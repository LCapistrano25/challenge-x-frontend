const TERMS_PATH = '/termos';
const PRIVACY_PATH = '/privacidade';

/** Rótulo da caixa de aceite, com os links para os dois textos. */
export function TermsLabel() {
  return (
    <>
      Aceito os{' '}
      <a href={TERMS_PATH} target="_blank" rel="noopener noreferrer">
        Termos de uso
      </a>{' '}
      e a{' '}
      <a href={PRIVACY_PATH} target="_blank" rel="noopener noreferrer">
        Política de privacidade
      </a>
      .
    </>
  );
}
