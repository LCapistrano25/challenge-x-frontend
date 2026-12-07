import { act, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NightBackdrop } from './NightBackdrop';

const webgl = vi.hoisted(() => ({ supported: true }));

vi.mock('@/features/public-panel', () => ({
  BrandMark: () => <svg data-testid="x-estatico" />,
  supportsWebGL: () => webgl.supported,
  ConstellationScene: () => <div data-testid="cena" />,
}));

function mockMedia(matching: string[]) {
  window.matchMedia = vi.fn((query: string) => ({
    matches: matching.some((m) => query.includes(m)),
  })) as unknown as typeof window.matchMedia;
}

async function afterFirstPaint() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(200);
  });
}

describe('NightBackdrop', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    webgl.supported = true;
    mockMedia([]);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('monta a cena só depois do primeiro paint, mantendo o X estático por baixo', async () => {
    render(<NightBackdrop />);

    expect(screen.queryByTestId('cena')).not.toBeInTheDocument();
    expect(screen.getByTestId('x-estatico')).toBeInTheDocument();
    await afterFirstPaint();
    expect(screen.getByTestId('cena')).toBeInTheDocument();
  });

  it('não monta a cena sem WebGL', async () => {
    webgl.supported = false;
    render(<NightBackdrop />);
    await afterFirstPaint();

    expect(screen.queryByTestId('cena')).not.toBeInTheDocument();
    expect(screen.getByTestId('x-estatico')).toBeInTheDocument();
  });

  it('não monta a cena com movimento reduzido', async () => {
    mockMedia(['prefers-reduced-motion']);
    render(<NightBackdrop />);
    await afterFirstPaint();

    expect(screen.queryByTestId('cena')).not.toBeInTheDocument();
    expect(screen.getByTestId('x-estatico')).toBeInTheDocument();
  });

  it('não monta a cena em coluna única (celular e tablet)', async () => {
    mockMedia(['max-width']);
    render(<NightBackdrop />);
    await afterFirstPaint();

    expect(screen.queryByTestId('cena')).not.toBeInTheDocument();
  });

  it('é decorativo: fica escondido de leitores de tela', () => {
    const { container } = render(<NightBackdrop />);

    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });
});
