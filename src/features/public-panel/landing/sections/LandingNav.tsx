import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { IconClose, IconMenu } from '@/shared/ui';
import { BrandMark } from '../BrandMark';
import { useAccessLink } from '../useAccessLink';
import styles from '../Landing.module.css';

/** Seções da home viram "/#secao" para funcionar também a partir da vitrine e do acervo. */
const LINKS = [
  { to: '/#inicio', label: 'Início' },
  { to: '/#sobre', label: 'Sobre o Desafio X' },
  { to: '/#como-funciona', label: 'Como funciona' },
  { to: '/projetos', label: 'Projetos', route: true },
  { to: '/acervo', label: 'Acervo', route: true },
  { to: '/#regulamento', label: 'Regulamento' },
] as const;

const linkClass = ({ isActive }: { isActive: boolean }) => (isActive ? styles.navActive : '');

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname, hash } = useLocation();
  // "Início" fica marcado na home enquanto nenhuma outra seção foi escolhida.
  const onHome = pathname === '/' && (hash === '' || hash === '#inicio');
  return LINKS.map((link) =>
    'route' in link ? (
      <NavLink key={link.to} to={link.to} className={linkClass} onClick={onNavigate}>
        {link.label}
      </NavLink>
    ) : (
      <Link
        key={link.to}
        to={link.to}
        onClick={onNavigate}
        className={link.to === '/#inicio' && onHome ? styles.navActive : undefined}
        aria-current={link.to === '/#inicio' && onHome ? 'page' : undefined}
      >
        {link.label}
      </Link>
    ),
  );
}

/** `overHero`: transparente sobre o hero da home; nas demais páginas, sempre sólida. */
export function LandingNav({ overHero = true }: { overHero?: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const access = useAccessLink();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <header className={styles.nav} data-solid={!overHero || scrolled || open || undefined}>
      <div className={styles.navInner}>
        <Link to="/" className={styles.brand} onClick={close}>
          <BrandMark />
          <span>Desafio X</span>
        </Link>

        <nav aria-label="Navegação principal" className={styles.navLinks}>
          <NavItems />
        </nav>

        <Link to={access.to} className={styles.navLogin}>
          {access.label}
        </Link>

        <button
          type="button"
          className={styles.navToggle}
          aria-expanded={open}
          aria-controls="landing-menu"
          aria-label={open ? 'Fechar menu' : 'Abrir menu'}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <IconClose size={24} /> : <IconMenu size={24} />}
        </button>
      </div>

      {open && (
        <nav id="landing-menu" aria-label="Menu" className={styles.drawer}>
          <NavItems onNavigate={close} />
          <Link to={access.to} className={styles.drawerLogin} onClick={close}>
            {access.label}
          </Link>
        </nav>
      )}
    </header>
  );
}
