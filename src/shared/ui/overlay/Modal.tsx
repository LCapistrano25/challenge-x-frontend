import * as Dialog from '@radix-ui/react-dialog';
import { useState, type ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { IconClose } from '../icons';
import styles from './Modal.module.css';

export interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

// O Radix cuida de foco preso, tecla Esc, leitor de tela e rolagem do fundo.
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = 'md',
}: ModalProps) {
  // Sem Dialog.Trigger, o Radix devolveria o foco ao body. A origem é lida na renderização que abre,
  // antes do autoFocus dos filhos, e trocada a cada abertura.
  const [wasOpen, setWasOpen] = useState(false);
  const [returnFocus, setReturnFocus] = useState<HTMLElement | null>(null);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setReturnFocus(document.activeElement as HTMLElement | null);
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content
          className={cn(styles.content, styles[size])}
          {...(description ? {} : { 'aria-describedby': undefined })} // sem descrição, evita o aviso do Radix
          onCloseAutoFocus={(event) => {
            if (!returnFocus?.isConnected) return;
            event.preventDefault();
            returnFocus.focus();
          }}
        >
          <header className={styles.header}>
            <div>
              <Dialog.Title className={styles.title}>{title}</Dialog.Title>
              {description && (
                <Dialog.Description className={styles.description}>
                  {description}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close className={styles.close} aria-label="Fechar">
              <IconClose size={20} />
            </Dialog.Close>
          </header>

          {children && <div className={styles.body}>{children}</div>}
          {footer && <footer className={styles.footer}>{footer}</footer>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
