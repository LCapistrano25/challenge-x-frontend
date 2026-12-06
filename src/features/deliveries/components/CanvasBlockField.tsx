import { useId, useRef, useState } from 'react';
import { CANVAS_SWOT_TEXT_MAX } from '../lib/submission';
import styles from './Delivery.module.css';

/**
 * Bloco do canvas com a dica fixa num botão: abre por clique, toque ou teclado (Enter/Espaço)
 * e fecha com Esc, voltando o foco ao botão. Não depende de passar o mouse.
 */
export function CanvasBlockField({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (text: string) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  return (
    <div
      className={styles.field}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        event.stopPropagation();
        setOpen(false);
        button.current?.focus();
      }}
    >
      <div className={styles.labelRow}>
        <label htmlFor={`${id}-text`} className={styles.label}>
          {label}
        </label>
        <button
          ref={button}
          type="button"
          className={styles.hintButton}
          aria-expanded={open}
          aria-controls={`${id}-hint`}
          aria-label={`Dica: ${label}`}
          onClick={() => setOpen((current) => !current)}
        >
          Dica
        </button>
      </div>
      {open && (
        <p id={`${id}-hint`} className={styles.hintText}>
          {hint}
        </p>
      )}
      <textarea
        id={`${id}-text`}
        className={styles.textarea}
        rows={2}
        maxLength={CANVAS_SWOT_TEXT_MAX}
        aria-describedby={open ? `${id}-hint` : undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
