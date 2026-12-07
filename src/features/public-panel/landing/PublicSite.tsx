import { MotionConfig } from 'motion/react';
import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { PublicSiteContext } from '@/shared/lib/public-site';
import { LandingFooter } from './sections/LandingFooter';
import { LandingNav } from './sections/LandingNav';
import styles from './Landing.module.css';

const DISPLAY_FONT =
  'https://fonts.googleapis.com/css2?family=Inter+Tight:wght@600;700;800&display=swap';

/** A fonte de títulos só carrega no painel público; sem ela, o texto cai na Inter (nada trava). */
function useDisplayFont() {
  useEffect(() => {
    if (document.querySelector(`link[href="${DISPLAY_FONT}"]`)) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = DISPLAY_FONT;
    document.head.appendChild(link);
  }, []);
}

/** Moldura do Painel Público para quem não está logado: navbar e rodapé da landing. */
export function PublicSite() {
  useDisplayFont();
  const { pathname } = useLocation();
  const isHome = pathname === '/';

  return (
    <PublicSiteContext.Provider value>
      <MotionConfig reducedMotion="user">
        <div className={styles.landing}>
          <LandingNav overHero={isHome} />
          <main
            id="conteudo"
            tabIndex={-1}
            className={isHome ? styles.main : `${styles.main} ${styles.siteMain}`}
          >
            <Outlet />
          </main>
          <LandingFooter />
        </div>
      </MotionConfig>
    </PublicSiteContext.Provider>
  );
}
