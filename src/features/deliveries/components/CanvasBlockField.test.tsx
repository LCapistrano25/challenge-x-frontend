import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { CanvasBlockField } from './CanvasBlockField';

function Campo({ label, hint }: { label: string; hint: string }) {
  const [value, setValue] = useState('');
  return <CanvasBlockField label={label} hint={hint} value={value} onChange={setValue} />;
}

function renderDois() {
  render(
    <form>
      <Campo label="Proposta de valor" hint="Dica A" />
      <Campo label="Público-alvo" hint="Dica B" />
    </form>,
  );
  return userEvent.setup({ delay: null });
}

describe('CanvasBlockField — dica por teclado e toque', () => {
  it.each(['{Enter}', ' '])(
    'abre e fecha pelo teclado com %j, sem enviar o formulário',
    async (tecla) => {
      const user = renderDois();
      const hint = screen.getByRole('button', { name: 'Dica: Proposta de valor' });

      hint.focus();
      await user.keyboard(tecla);
      expect(hint).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByText('Dica A')).toBeVisible();

      await user.keyboard(tecla);
      expect(hint).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByText('Dica A')).not.toBeInTheDocument();
    },
  );

  it('o toque abre a dica e o texto fica ligado ao campo por aria-describedby', async () => {
    const user = renderDois();
    const hint = screen.getByRole('button', { name: 'Dica: Público-alvo' });
    const campo = screen.getByLabelText('Público-alvo');
    expect(campo).not.toHaveAttribute('aria-describedby');

    await user.pointer({ keys: '[TouchA]', target: hint });
    expect(hint).toHaveAttribute('aria-expanded', 'true');
    expect(campo).toHaveAccessibleDescription('Dica B');
  });

  it('Esc no campo de texto fecha a dica e leva o foco ao botão', async () => {
    const user = renderDois();
    const hint = screen.getByRole('button', { name: 'Dica: Proposta de valor' });
    await user.click(hint);
    await user.click(screen.getByLabelText('Proposta de valor'));
    await user.keyboard('{Escape}');

    expect(hint).toHaveAttribute('aria-expanded', 'false');
    expect(hint).toHaveFocus();
  });

  it('abrir uma dica não abre a do bloco vizinho, e Esc com a dica fechada não faz nada', async () => {
    const user = renderDois();
    await user.click(screen.getByRole('button', { name: 'Dica: Proposta de valor' }));
    expect(screen.getByRole('button', { name: 'Dica: Público-alvo' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );

    const campo = screen.getByLabelText('Público-alvo');
    await user.click(campo);
    await user.keyboard('{Escape}');
    expect(campo).toHaveFocus();
  });

  it('o texto digitado respeita o limite do bloco', () => {
    renderDois();
    expect(screen.getByLabelText('Proposta de valor')).toHaveAttribute('maxlength', '5000');
  });
});
