import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useState } from 'react';
import {
  createMemoryRouter,
  Outlet,
  RouterProvider,
  useNavigate,
  useOutletContext,
} from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { ConfirmDialog } from './ConfirmDialog';
import { DropdownMenu } from './DropdownMenu';
import { Modal } from './Modal';

// O Radix devolve o foco num setTimeout depois de desmontar o conteúdo.
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 30)));

let consoleError: MockInstance;
beforeEach(() => {
  consoleError = vi.spyOn(console, 'error');
});
afterEach(() => {
  expect(consoleError).not.toHaveBeenCalled();
  consoleError.mockRestore();
});

describe('Modal: devolução do foco nas bordas', () => {
  it('aberto sem clique (foco no body): fechar não gera erro e o foco fica no body', async () => {
    function Programatico() {
      const [open, setOpen] = useState(true);
      return (
        <Modal open={open} onOpenChange={setOpen} title="Aviso">
          <p>Conteúdo</p>
        </Modal>
      );
    }
    const user = userEvent.setup();
    render(<Programatico />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await settle();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(document.body);
  });

  it('desmontado pelo pai com open fixo (padrão SearchStudentsDialog/TeacherDialog): o foco volta à origem', async () => {
    function Condicional() {
      const [show, setShow] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setShow(true)}>
            Editar
          </button>
          {show && (
            <Modal open onOpenChange={(open) => !open && setShow(false)} title="Editar">
              <p>Conteúdo</p>
            </Modal>
          )}
        </>
      );
    }
    const user = userEvent.setup();
    render(<Condicional />);
    await user.click(screen.getByRole('button', { name: 'Editar' }));
    await user.keyboard('{Escape}');
    await settle();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Editar' })).toHaveFocus();
  });

  it('com campo autoFocus no conteúdo: o foco volta à origem ao fechar', async () => {
    function ComAutoFocus() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Buscar
          </button>
          <Modal open={open} onOpenChange={setOpen} title="Buscar">
            <input aria-label="Nome" autoFocus />
          </Modal>
        </>
      );
    }
    const user = userEvent.setup();
    render(<ComAutoFocus />);
    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(screen.getByLabelText('Nome')).toHaveFocus();

    await user.keyboard('{Escape}');
    await settle();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Buscar' })).toHaveFocus();
  });
});

describe('Modal sobre Modal', () => {
  function Empilhado({ trocar = false }: { trocar?: boolean }) {
    const [a, setA] = useState(false);
    const [b, setB] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setA(true)}>
          Abrir A
        </button>
        <Modal
          open={a}
          onOpenChange={setA}
          title="Modal A"
          footer={
            <button
              type="button"
              onClick={() => {
                if (trocar) setA(false);
                setB(true);
              }}
            >
              Abrir B
            </button>
          }
        >
          <p>Conteúdo A</p>
        </Modal>
        <Modal
          open={b}
          onOpenChange={setB}
          title="Modal B"
          footer={
            <button type="button" onClick={() => setB(false)}>
              Voltar
            </button>
          }
        >
          <p>Conteúdo B</p>
        </Modal>
      </>
    );
  }

  it('B aberto de dentro de A: fechar B devolve o foco ao botão de A; fechar A, ao botão da página', async () => {
    const user = userEvent.setup();
    render(<Empilhado />);
    await user.click(screen.getByRole('button', { name: 'Abrir A' }));
    await user.click(screen.getByRole('button', { name: 'Abrir B' }));
    await settle();
    const b = screen.getByRole('dialog', { name: 'Modal B' });
    expect(b).toContainElement(document.activeElement as HTMLElement);

    await user.keyboard('{Escape}');
    await settle();
    expect(screen.queryByRole('dialog', { name: 'Modal B' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir B' })).toHaveFocus();

    await user.keyboard('{Escape}');
    await settle();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir A' })).toHaveFocus();
  });

  it('A fecha e abre B no mesmo clique: o foco fica dentro de B, não no botão atrás do overlay', async () => {
    const user = userEvent.setup();
    render(<Empilhado trocar />);
    await user.click(screen.getByRole('button', { name: 'Abrir A' }));
    await user.click(screen.getByRole('button', { name: 'Abrir B' }));
    await settle();

    expect(screen.queryByRole('dialog', { name: 'Modal A' })).not.toBeInTheDocument();
    const b = screen.getByRole('dialog', { name: 'Modal B' });
    expect(b).toContainElement(document.activeElement as HTMLElement);

    await user.click(within(b).getByRole('button', { name: 'Voltar' }));
    await settle();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    // Comportamento registrado: o botão de origem de B saiu com A, então o foco cai no body.
    expect(document.activeElement).toBe(document.body);
  });
});

describe('Fluxo que tira da página o botão de origem', () => {
  function Lista() {
    const [items, setItems] = useState(['Alfa', 'Beta']);
    const [removing, setRemoving] = useState<string | null>(null);
    return (
      <>
        <ul>
          {items.map((item) => (
            <li key={item}>
              {item}
              <button type="button" onClick={() => setRemoving(item)}>
                Excluir {item}
              </button>
            </li>
          ))}
        </ul>
        <ConfirmDialog
          open={removing !== null}
          onOpenChange={(open) => !open && setRemoving(null)}
          title={`Excluir ${removing}?`}
          confirmLabel="Excluir"
          tone="danger"
          onConfirm={() => {
            setItems((current) => current.filter((item) => item !== removing));
            setRemoving(null);
          }}
        />
      </>
    );
  }

  it('confirmar a exclusão remove a linha sem erro e o foco não fica num nó solto', async () => {
    const user = userEvent.setup();
    render(<Lista />);
    await user.click(screen.getByRole('button', { name: 'Excluir Alfa' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Excluir' }));
    await settle();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Excluir Alfa' })).not.toBeInTheDocument();
    expect(document.activeElement).toBe(document.body);

    // A página segue usável: o próximo Tab chega à linha que sobrou.
    await user.tab();
    expect(screen.getByRole('button', { name: 'Excluir Beta' })).toHaveFocus();
  });

  it('cancelar devolve o foco ao botão da linha', async () => {
    const user = userEvent.setup();
    render(<Lista />);
    await user.click(screen.getByRole('button', { name: 'Excluir Beta' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }));
    await settle();

    expect(screen.getByRole('button', { name: 'Excluir Beta' })).toHaveFocus();
  });
});

describe('Modal aberto de um item de DropdownMenu', () => {
  function Conta() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <DropdownMenu
          trigger={
            <button type="button" aria-label="Opções da conta">
              Conta
            </button>
          }
          items={[{ label: 'Sair', tone: 'danger', onSelect: () => setOpen(true) }]}
        />
        <ConfirmDialog
          open={open}
          onOpenChange={setOpen}
          title="Deseja mesmo sair?"
          confirmLabel="Sair"
          tone="danger"
          onConfirm={() => setOpen(false)}
        />
      </>
    );
  }

  async function abrirPeloMenu() {
    const user = userEvent.setup();
    render(<Conta />);
    await user.click(screen.getByRole('button', { name: 'Opções da conta' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Sair' }));
    await settle();
    const dialog = screen.getByRole('dialog', { name: 'Deseja mesmo sair?' });
    // O menu devolve o foco ao gatilho num setTimeout; a armadilha do Modal o segura dentro.
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    return { user, dialog };
  }

  it('o foco abre dentro do modal e, ao cancelar, não fica num nó solto', async () => {
    const { user, dialog } = await abrirPeloMenu();
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    await settle();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem')).not.toBeInTheDocument();
    const active = document.activeElement;
    expect(active === document.body || active?.isConnected).toBe(true);
    // Comportamento registrado: o item do menu sumiu, então o foco não volta ao gatilho.
    expect(active).toBe(document.body);
  });

  it('fechar pelo Esc também não gera erro', async () => {
    const { user } = await abrirPeloMenu();
    await user.keyboard('{Escape}');
    await settle();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(document.activeElement).toBe(document.body));
  });
});

describe('Origem guardada na renderização que abre', () => {
  function ComOrigem({ autoFocus = false }: { autoFocus?: boolean }) {
    const [open, setOpen] = useState(false);
    controle.setOpen = setOpen;
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Abrir
        </button>
        <Modal open={open} onOpenChange={setOpen} title="Título">
          {autoFocus ? <input aria-label="Nome" autoFocus /> : <p>Conteúdo</p>}
        </Modal>
      </>
    );
  }
  const controle: { setOpen: (open: boolean) => void } = { setOpen: () => {} };

  it.each([false, true])(
    'em StrictMode (autoFocus=%s): o foco fica dentro enquanto aberto e volta à origem ao fechar',
    async (autoFocus) => {
      const user = userEvent.setup();
      render(
        <StrictMode>
          <ComOrigem autoFocus={autoFocus} />
        </StrictMode>,
      );
      await user.click(screen.getByRole('button', { name: 'Abrir' }));
      await settle();
      expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement);

      await user.keyboard('{Escape}');
      await settle();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Abrir' })).toHaveFocus();
    },
  );

  it('open alternado (true, false, true) antes dos timers: o foco fica dentro e, ao fechar, vai ao body', async () => {
    const user = userEvent.setup();
    render(<ComOrigem />);
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    act(() => controle.setOpen(false));
    act(() => controle.setOpen(true));
    await settle();

    const dialog = screen.getByRole('dialog');
    expect(dialog).toContainElement(document.activeElement as HTMLElement);

    await user.keyboard('{Escape}');
    await settle();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    // A reabertura acontece com o foco no body (o Radix ainda não devolveu o foco): é a origem.
    expect(document.activeElement).toBe(document.body);
  });

  it('montado já aberto pelo pai, com a origem que some depois: fecha sem erro e o foco vai ao body', async () => {
    function Pai() {
      const [show, setShow] = useState(false);
      return (
        <>
          {!show && (
            <button type="button" onClick={() => setShow(true)}>
              Detalhes
            </button>
          )}
          {show && (
            <Modal open onOpenChange={(open) => !open && setShow(false)} title="Detalhes">
              <p>Conteúdo</p>
            </Modal>
          )}
        </>
      );
    }
    const user = userEvent.setup();
    render(<Pai />);
    await user.click(screen.getByRole('button', { name: 'Detalhes' }));
    await settle();
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement);

    await user.keyboard('{Escape}');
    await settle();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(document.body);
  });
});

describe('Modal que fica montado e fecha numa troca de rota', () => {
  function Layout() {
    const [open, setOpen] = useState(false);
    const navigate = useNavigate();
    return (
      <>
        <Outlet context={setOpen} />
        <ConfirmDialog
          open={open}
          onOpenChange={setOpen}
          title="Ir para a lista?"
          onConfirm={() => {
            setOpen(false);
            void navigate('/lista');
          }}
        />
      </>
    );
  }
  function Pagina() {
    const setOpen = useOutletContext<(open: boolean) => void>();
    return (
      <button type="button" onClick={() => setOpen(true)}>
        Concluir
      </button>
    );
  }

  it('a origem sai com a página: fecha sem erro, sem foco num nó solto', async () => {
    const router = createMemoryRouter(
      [
        {
          element: <Layout />,
          children: [
            { path: '/', element: <Pagina /> },
            { path: '/lista', element: <h1>Lista</h1> },
          ],
        },
      ],
      { initialEntries: ['/'] },
    );
    const user = userEvent.setup();
    render(<RouterProvider router={router} />);
    await user.click(screen.getByRole('button', { name: 'Concluir' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirmar' }));
    await settle();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Lista' })).toBeInTheDocument();
    expect(document.activeElement).toBe(document.body);
  });

  it('voltar à rota de origem e reabrir guarda o botão novo, não o antigo', async () => {
    const router = createMemoryRouter(
      [
        {
          element: <Layout />,
          children: [
            { path: '/', element: <Pagina /> },
            { path: '/lista', element: <h1>Lista</h1> },
          ],
        },
      ],
      { initialEntries: ['/'] },
    );
    const user = userEvent.setup();
    render(<RouterProvider router={router} />);
    await user.click(screen.getByRole('button', { name: 'Concluir' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirmar' }));
    await settle();
    await act(() => router.navigate('/'));

    await user.click(screen.getByRole('button', { name: 'Concluir' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }));
    await settle();
    expect(screen.getByRole('button', { name: 'Concluir' })).toHaveFocus();
  });
});
