import { act, renderHook } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { stubMatchMedia } from '@/test/match-media';
import { MOBILE_QUERY, useIsMobile } from './use-is-mobile';

describe('useIsMobile', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sem matchMedia (jsdom) assume desktop', () => {
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(false);
  });

  it('acompanha a media query e solta o ouvinte ao desmontar', () => {
    const media = stubMatchMedia(true);
    const { result, unmount } = renderHook(() => useIsMobile());

    expect(window.matchMedia).toHaveBeenCalledWith(MOBILE_QUERY);
    expect(result.current).toBe(true);

    act(() => media.change(false));
    expect(result.current).toBe(false);

    const listener = media.mql.addEventListener.mock.calls[0]?.[1];
    unmount();
    expect(media.mql.removeEventListener).toHaveBeenCalledWith('change', listener);
  });
});
