import { Link, Outlet } from 'react-router-dom';
import { cn } from '@/shared/lib/cn';
import { IconHelp } from '@/shared/ui';
import styles from './AuthLayout.module.css';
import { NightBackdrop } from './NightBackdrop';

type AuthLayoutProps = {
  /** `photo` é o fundo das telas de primeiro acesso; `night` é o tema noite do login. */
  variant?: 'plain' | 'photo' | 'night';
  /**
   * Sem barra superior: a própria página traz a marca e a ajuda (login imersivo).
   * Padrão `true` para as demais telas de acesso.
   */
  showHeader?: boolean;
};

/**
 * Moldura das telas de acesso (login e primeiro acesso).
 * Não tem sidebar: quem ainda não entrou não precisa do menu da plataforma.
 */
export function AuthLayout({ variant = 'plain', showHeader = true }: AuthLayoutProps) {
  return (
    <div
      className={cn(
        styles.page,
        variant === 'photo' && styles.photo,
        variant === 'night' && styles.night,
        !showHeader && styles.immersive,
      )}
    >
      {variant === 'night' && <NightBackdrop />}
      {showHeader && (
        <header className={styles.header}>
          <Link to="/" className={styles.brand}>
            <img src="/logo.svg" alt="" width={24} height={24} />
            Desafio X
          </Link>
          <a className={styles.help} href="mailto:suporte@desafiox.com">
            <IconHelp size={18} aria-hidden="true" />
            Precisa de ajuda?
          </a>
        </header>
      )}
      <main className={styles.content}>
        <Outlet />
      </main>
      <footer className={styles.footer}>
        <span>© {new Date().getFullYear()} Desafio X. Todos os direitos reservados.</span>
        <span>Projetos e inovação acadêmica</span>
      </footer>
    </div>
  );
}
