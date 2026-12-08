import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { AppLayout } from './AppLayout';

vi.mock('@/features/auth', () => ({ ROLE_LABEL: {}, useAuth: () => ({ user: null }) }));

function renderLayout() {
  const router = createMemoryRouter(
    [
      {
        element: <AppLayout area="Acadêmico" nav={[]} />,
        children: [{ path: '/', element: null }],
      },
    ],
    { initialEntries: ['/'] },
  );
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe('AppLayout', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('publica a altura real do cabeçalho em --app-header-height e limpa ao desmontar', () => {
    let notify = () => {};
    const observe = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          notify = callback;
        }
        observe = observe;
        disconnect = disconnect;
      },
    );
    const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(64);
    const root = document.documentElement.style;

    const { unmount, container } = renderLayout();
    expect(root.getPropertyValue('--app-header-height')).toBe('64px');
    expect(observe).toHaveBeenCalledWith(container.querySelector('header.app-header'));

    // O título quebra em duas linhas no celular e a barra cresce.
    height.mockReturnValue(87);
    notify();
    expect(root.getPropertyValue('--app-header-height')).toBe('87px');

    unmount();
    expect(disconnect).toHaveBeenCalled();
    expect(root.getPropertyValue('--app-header-height')).toBe('');
  });

  it('sem ResizeObserver (jsdom) renderiza sem gravar a altura', () => {
    vi.stubGlobal('ResizeObserver', undefined);

    const { container } = renderLayout();

    expect(container.querySelector('header.app-header')).toBeInTheDocument();
    expect(document.documentElement.style.getPropertyValue('--app-header-height')).toBe('');
  });
});
