import { Link } from 'react-router-dom';
import { BrandMark } from '../BrandMark';
import { useAccessLink } from '../useAccessLink';
import styles from '../Landing.module.css';

export function LandingFooter() {
  const access = useAccessLink();
  return (
    <footer className={styles.footer}>
      <div className={`${styles.container} ${styles.footerGrid}`}>
        <div className={styles.footerBrand}>
          <span className={styles.brand}>
            <BrandMark />
            <span>Desafio X</span>
          </span>
          <p>
            Projeto educacional do Centro Universitário Católica do Tocantins (UniCatólica),
            alinhado aos Objetivos de Desenvolvimento Sustentável da ONU.
          </p>
        </div>

        <nav aria-label="Navegação do rodapé" className={styles.footerCols}>
          <div>
            <h2 className={styles.footerTitle}>Competição</h2>
            <ul>
              <li>
                <Link to="/#sobre">Sobre o Desafio X</Link>
              </li>
              <li>
                <Link to="/#como-funciona">Como funciona</Link>
              </li>
              <li>
                <Link to="/#regulamento">Regulamento</Link>
              </li>
            </ul>
          </div>
          <div>
            <h2 className={styles.footerTitle}>Projetos</h2>
            <ul>
              <li>
                <Link to="/projetos">Vitrine de projetos</Link>
              </li>
              <li>
                <Link to="/acervo">Acervo e vencedores</Link>
              </li>
            </ul>
          </div>
          <div>
            <h2 className={styles.footerTitle}>Plataforma</h2>
            <ul>
              <li>
                <Link to={access.to}>{access.label}</Link>
              </li>
              <li>
                <Link to="/termos">Termos de uso</Link>
              </li>
              <li>
                <Link to="/privacidade">Política de privacidade</Link>
              </li>
            </ul>
          </div>
        </nav>
      </div>
      <div className={`${styles.container} ${styles.footerBottom}`}>
        <p>© {new Date().getFullYear()} Desafio X · UniCatólica</p>
      </div>
    </footer>
  );
}
