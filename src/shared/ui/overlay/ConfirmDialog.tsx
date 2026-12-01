import { useState } from 'react';
import { Button } from '../Button/Button';
import { Modal } from './Modal';
import { Textarea } from '../forms/Textarea';
import { TextField } from '../forms/TextField';

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  loading?: boolean;
  // Quando informado, exige uma justificativa (ex.: desclassificar equipe, ajuste pontual de nota).
  reason?: { label: string; placeholder?: string; minLength?: number };
  /** Frase que precisa ser digitada para liberar uma ação sem volta. */
  confirmText?: string;
  onConfirm: (reason?: string) => void;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  tone = 'primary',
  loading = false,
  reason,
  confirmText,
  onConfirm,
}: ConfirmDialogProps) {
  const [texto, setTexto] = useState('');
  const minimo = reason?.minLength ?? 1;
  const [digitado, setDigitado] = useState('');
  const podeConfirmar =
    (!reason || texto.trim().length >= minimo) && (!confirmText || digitado.trim() === confirmText);

  function handleOpenChange(next: boolean) {
    if (!next) {
      // limpa ao fechar
      setTexto('');
      setDigitado('');
    }
    onOpenChange(next);
  }

  return (
    <Modal
      open={open}
      onOpenChange={handleOpenChange}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={() => handleOpenChange(false)} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            loading={loading}
            disabled={!podeConfirmar}
            onClick={() => onConfirm(reason ? texto.trim() : undefined)}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {reason && (
        <Textarea
          label={reason.label}
          placeholder={reason.placeholder}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          hint={minimo > 1 ? `Mínimo de ${minimo} caracteres.` : 'Campo obrigatório.'}
        />
      )}
      {confirmText && (
        <TextField
          label={`Digite ${confirmText} para confirmar`}
          value={digitado}
          autoComplete="off"
          onChange={(e) => setDigitado(e.target.value)}
        />
      )}
    </Modal>
  );
}
