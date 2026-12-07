import { useId, useRef, useState, type SyntheticEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { env } from '@/shared/config/env';
import { redirectTo } from '@/shared/lib/redirect';
import { Button, IconHelp, Input } from '@/shared/ui';
import {
  getLoginErrorMessage,
  getMicrosoftLoginUrl,
  simulateMicrosoftLogin,
} from '../api/auth.api';
import '@fontsource-variable/sora/wght.css';
import { CursorGlow } from '../components/CursorGlow';
import { LoginArt } from '../components/LoginArt';
import { MicrosoftMockPicker } from '../components/MicrosoftMockPicker';
import { isMicrosoftOAuthConfigured } from '../lib/microsoft-oauth';
import { homePathFor, needsProfile } from '../roles';
import { useAuth } from '../useAuth';
import styles from './LoginPage.module.css';

type LoginMode = 'academic' | 'external';

type LoginPageProps = {
  adminOnly?: boolean;
};

/** Regra de negócio violada no login (ex.: aluno tentando entrar por senha). */
class LoginRuleError extends Error {}

/** Códigos que o back-end ou o Entra ID podem devolver em ?error= após o retorno da Microsoft. */
const MICROSOFT_ERRORS: Record<string, string> = {
  microsoft_denied: 'O login com a Microsoft foi cancelado.',
  access_denied: 'O login com a Microsoft foi cancelado.',
  account_not_allowed: 'Esta conta Microsoft não tem acesso à plataforma.',
};

/** Seletor de contas simuladas: só em desenvolvimento com mocks ligados. */
const USE_MICROSOFT_MOCK = import.meta.env.DEV && env.enableMocks;

export function LoginPage({ adminOnly = false }: LoginPageProps) {
  const { user, login, logout, refresh } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState<LoginMode>(adminOnly ? 'external' : 'academic');
  const [email, setEmail] = useState(
    () => window.localStorage.getItem('challenge-x.remembered-email') ?? '',
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const passwordId = useId();
  const [rememberMe, setRememberMe] = useState(
    () => window.localStorage.getItem('challenge-x.remembered-email') !== null,
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Durante o login por senha o usuário já está no cache, mas a sessão ainda pode ser derrubada.
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);
  const [showMockPicker, setShowMockPicker] = useState(false);
  const shellRef = useRef<HTMLDivElement>(null);

  // A guarda cai quando a sessão rejeitada sai do cache (ou ao fim de um login que não a derrubou).
  if (!user && passwordSubmitting && !submitting) setPasswordSubmitting(false);

  const showAcademic = mode === 'academic' && !adminOnly;
  const showPasswordForm = !showAcademic || env.allowPasswordLoginForAllRoles;

  if (user && !passwordSubmitting) {
    return (
      <Navigate
        to={adminOnly && user.role !== 'ADMIN' ? '/acesso-negado' : homePathFor(user)}
        replace
      />
    );
  }

  const from = (location.state as { from?: string } | null)?.from;
  const callbackCode = searchParams.get('error');
  const callbackError = callbackCode
    ? (MICROSOFT_ERRORS[callbackCode] ??
      'Não foi possível entrar com a Microsoft. Tente novamente.')
    : null;

  function handleMicrosoft() {
    setError(null);
    if (USE_MICROSOFT_MOCK) {
      setShowMockPicker((visible) => !visible);
      return;
    }
    if (!isMicrosoftOAuthConfigured()) {
      setError('Login com a Microsoft não configurado nesta instalação.');
      return;
    }
    redirectTo(getMicrosoftLoginUrl(from));
  }

  async function handleMockPick(email: string) {
    setError(null);
    setSubmitting(true);
    try {
      await simulateMicrosoftLogin(email);
      await refresh(); // com a sessão aberta, o redirecionamento acontece no topo desta página
    } catch (err) {
      setError(getLoginErrorMessage(err));
      setSubmitting(false);
    }
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    // O form usa noValidate (mensagens próprias): sem esta checagem, o envio vazio ia para a API.
    const missing = !email.trim()
      ? password
        ? 'o e-mail'
        : 'o e-mail e a senha'
      : !password && 'a senha';
    if (missing) {
      setError(`Informe ${missing}.`);
      return;
    }
    setError(null);
    setSubmitting(true);
    setPasswordSubmitting(true);
    let sessionDropped = false;
    try {
      const loggedUser = await login({ email, password });
      if (adminOnly && loggedUser.role !== 'ADMIN') {
        sessionDropped = true;
        await logout();
        throw new LoginRuleError('Acesso administrativo não autorizado.');
      }
      if (
        !adminOnly &&
        !env.allowPasswordLoginForAllRoles &&
        (loggedUser.role === 'STUDENT' || loggedUser.role === 'TEACHER')
      ) {
        // Defesa extra: o back-end já deve recusar, mas o front não mantém essa sessão.
        sessionDropped = true;
        await logout();
        throw new LoginRuleError('Alunos e professores entram com a conta Microsoft.');
      }
      if (rememberMe) {
        window.localStorage.setItem('challenge-x.remembered-email', email);
      } else {
        window.localStorage.removeItem('challenge-x.remembered-email');
      }
      // Primeiro acesso pendente tem prioridade sobre qualquer rota de origem.
      const destination = needsProfile(loggedUser)
        ? homePathFor(loggedUser)
        : (from ?? homePathFor(loggedUser));
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err instanceof LoginRuleError ? err.message : getLoginErrorMessage(err));
    } finally {
      setSubmitting(false);
      if (!sessionDropped) setPasswordSubmitting(false);
    }
  }

  // Troca entre aluno/professor e avaliador externo; o admin não troca de modo.
  const modeLink = !adminOnly && (
    <button
      type="button"
      className={styles.modeLink}
      onClick={() => {
        setMode(mode === 'academic' ? 'external' : 'academic');
        setError(null);
      }}
    >
      {mode === 'academic' ? 'Avaliador externo' : 'Aluno ou professor'}
    </button>
  );

  return (
    <>
      {/* Brilho do fundo: fora da moldura, nunca dentro dela. */}
      <CursorGlow excludeRef={shellRef} />
      {/* Moldura dividida: cartão de login à esquerda, arte decorativa à direita. */}
      <div ref={shellRef} className={styles.shell}>
        <section className={styles.card}>
          {/* Sem barra superior no login: a marca abre o cartão e leva ao início. */}
          <Link to="/" className={styles.brand}>
            Desafio
            {/* Símbolo oficial no lugar do "X" digitado; o alt mantém o nome "Desafio X". */}
            <img className={styles.brandMark} src="/logo.svg" alt="X" width={20} height={20} />
          </Link>
          <div className={styles.header}>
            {adminOnly ? (
              <h1>Acesso administrativo</h1>
            ) : (
              <h1>
                Bem-vindo ao <span className={styles.brandWord}>Desafio</span>
                {' '}
                {/* Símbolo oficial no lugar do "X"; o alt mantém o nome "Bem-vindo ao Desafio X". */}
                <img className={styles.titleMark} src="/logo.svg" alt="X" width={32} height={32} />
              </h1>
            )}
            <p>
              {adminOnly
                ? 'Entre com suas credenciais de administrador.'
                : 'Entre para continuar na plataforma.'}
            </p>
          </div>

          {showAcademic && (
            <div className={styles.academic}>
              <Button
                type="button"
                variant="secondary"
                size="large"
                fullWidth
                className={styles.microsoftButton}
                disabled={submitting}
                onClick={handleMicrosoft}
              >
                <MicrosoftIcon />
                Entrar com a Microsoft
              </Button>
              <p>Use sua conta institucional para acessar.</p>
              {USE_MICROSOFT_MOCK && showMockPicker && (
                <MicrosoftMockPicker onPick={handleMockPick} disabled={submitting} />
              )}
              {/* Sem formulário de senha, o acesso de avaliador fica logo abaixo do botão Microsoft. */}
              {!showPasswordForm && <div className={styles.modeRow}>{modeLink}</div>}
            </div>
          )}
          {showPasswordForm && (
            <form onSubmit={handleSubmit} noValidate>
              <label>
                E-mail
                <Input
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </label>
              {/* O botão de visualizar fica fora do label: dentro, o nome do campo virava "Senha Visualizar senha". */}
              <div className={styles.passwordGroup}>
                <label htmlFor={passwordId}>Senha</label>
                <span className={styles.passwordField}>
                  <Input
                    id={passwordId}
                    className={styles.passwordInput}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className={styles.passwordToggle}
                    aria-label={showPassword ? 'Ocultar senha' : 'Visualizar senha'}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((visible) => !visible)}
                  >
                    {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                  </button>
                </span>
              </div>
              <div className={styles.formOptions}>
                <label className={styles.rememberMe}>
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(event) => setRememberMe(event.target.checked)}
                  />
                  <span>Lembrar de mim</span>
                </label>
                {modeLink}
              </div>
              {error && !showAcademic && <p role="alert">{error}</p>}
              <Button type="submit" size="large" fullWidth disabled={submitting}>
                {submitting ? 'Entrando…' : 'Entrar'}
              </Button>
            </form>
          )}
          {mode === 'academic' && (error ?? callbackError) && (
            <p role="alert">{error ?? callbackError}</p>
          )}
          <a className={styles.help} href="mailto:suporte@desafiox.com">
            <IconHelp size={16} aria-hidden="true" />
            Precisa de ajuda?
          </a>
        </section>
        <LoginArt />
      </div>
    </>
  );
}

function MicrosoftIcon() {
  return (
    <span className={styles.microsoftIcon} aria-hidden="true">
      <span />
      <span />
      <span />
      <span />
    </span>
  );
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m3 3 18 18M10.6 6.2A10.7 10.7 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3.1 3.8M6.3 6.8C3.9 8.3 2.5 12 2.5 12s3.5 6 9.5 6a9.8 9.8 0 0 0 2.4-.3" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  );
}
