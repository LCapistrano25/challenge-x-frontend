/** O "X" do logotipo (public/logo.svg). O path também alimenta a peça 3D do hero. */
export const BRAND_X_PATH =
  'M14.7402 27.4015H2.80315C4.81928 26.8017 7.04763 27.835 16.0945 14.8976L8.31496 5.22827H14.7402L19.7795 11.559L25.4173 5.22827H30.8976L22.6457 14.8976L30.8976 27.4015H25.4173L19.7795 18.2991L14.7402 27.4015Z';

export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" fill="currentColor">
      <path d={BRAND_X_PATH} />
    </svg>
  );
}
