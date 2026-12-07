import { act, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NightBackdrop } from './NightBackdrop';

const webgl = vi.hoisted(() => ({ supported: true }));

vi.mock('@/features/public-panel', () => ({
  BrandMark: () => <svg data-testid="x-estatico" />,
  supportsWebGL: () => webgl.supported,
  ConstellationScene: ({ entrance }: { entrance?: string }) => (
    <div data-testid="cena" data-entrance={entrance} />
  ),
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

  it('usa a entrada "bloom": as partículas nascem dentro do X, não numa nuvem do tamanho da caixa', async () => {
    render(<NightBackdrop />);
    await afterFirstPaint();

    expect(screen.getByTestId('cena')).toHaveAttribute('data-entrance', 'bloom');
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

  it('também monta a cena em coluna única (celular e tablet): a marca animada não some', async () => {
    mockMedia(['max-width']);
    render(<NightBackdrop />);
    await afterFirstPaint();

    expect(screen.getByTestId('cena')).toBeInTheDocument();
  });

  it('é decorativo: fica escondido de leitores de tela', () => {
    const { container } = render(<NightBackdrop />);

    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('NightBackdrop: bordas', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    webgl.supported = true;
    mockMedia([]);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('só consulta movimento reduzido, não a largura da tela', async () => {
    mockMedia([]);
    render(<NightBackdrop />);
    await afterFirstPaint();

    const asked = vi.mocked(window.matchMedia).mock.calls.map(([query]) => query);
    expect(asked).toEqual(['(prefers-reduced-motion: reduce)']);
    expect(screen.getByTestId('cena')).toBeInTheDocument();
  });

  it('com movimento reduzido E viewport estreita juntos, não monta a cena', async () => {
    mockMedia(['prefers-reduced-motion', 'max-width']);
    render(<NightBackdrop />);
    await afterFirstPaint();

    expect(screen.queryByTestId('cena')).not.toBeInTheDocument();
  });

  it('sem matchMedia (navegador antigo) a cena ainda monta com WebGL', async () => {
    // @ts-expect-error simula ambiente sem matchMedia
    window.matchMedia = undefined;
    render(<NightBackdrop />);
    await afterFirstPaint();

    expect(screen.getByTestId('cena')).toBeInTheDocument();
  });

  it('ao sair antes dos 120 ms, cancela o timer e não monta a cena nem avisa de estado', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { unmount } = render(<NightBackdrop />);

    unmount();
    expect(vi.getTimerCount()).toBe(0);
    await afterFirstPaint();

    expect(screen.queryByTestId('cena')).not.toBeInTheDocument();
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it('sem WebGL nem chega a agendar o timer da cena', () => {
    webgl.supported = false;
    render(<NightBackdrop />);

    expect(vi.getTimerCount()).toBe(0);
  });

  it('a cena e o X estático dividem a mesma caixa, dentro do fundo decorativo', async () => {
    const { container } = render(<NightBackdrop />);
    await afterFirstPaint();

    const box = screen.getByTestId('cena').parentElement;
    expect(box).toContainElement(screen.getByTestId('x-estatico'));
    expect(box).not.toBe(container.firstElementChild);
    expect(container.firstElementChild).toContainElement(box);
  });
});
