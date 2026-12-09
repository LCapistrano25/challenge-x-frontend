import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Modal } from './Modal';

function Exemplo({ removerOrigem = false }: { removerOrigem?: boolean }) {
  const [open, setOpen] = useState(false);
  const [origem, setOrigem] = useState(true);

  return (
    <>
      {origem && (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            if (removerOrigem) setOrigem(false);
          }}
        >
          Abrir
        </button>
      )}
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Título"
        footer={
          <button type="button" onClick={() => setOpen(false)}>
            Cancelar
          </button>
        }
      >
        <p>Conteúdo</p>
      </Modal>
    </>
  );
}

async function abrir() {
  const user = userEvent.setup();
  render(<Exemplo />);
  await user.click(screen.getByRole('button', { name: 'Abrir' }));
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  return user;
}

describe('Modal', () => {
  it('devolve o foco ao botão que abriu ao fechar pelo Esc', async () => {
    const user = await abrir();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Abrir' })).toHaveFocus());
  });

  it('devolve o foco ao botão que abriu ao fechar pelo X', async () => {
    const user = await abrir();
    await user.click(screen.getByRole('button', { name: 'Fechar' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Abrir' })).toHaveFocus());
  });

  it('devolve o foco ao botão que abriu ao fechar por um botão do rodapé', async () => {
    const user = await abrir();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Abrir' })).toHaveFocus());
  });

  it('não quebra quando o elemento de origem saiu da página', async () => {
    const user = userEvent.setup();
    render(<Exemplo removerOrigem />);
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Abrir' })).not.toBeInTheDocument();
  });
});
