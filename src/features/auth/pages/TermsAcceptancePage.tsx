import { useRef, useState, type SyntheticEvent } from 'react';
import { getFieldErrors } from '@/shared/lib/api-error';
import { Button, Checkbox } from '@/shared/ui';
import { acceptTerms, getProfileErrorMessage } from '../api/profile.api';
import { LogoutButton } from '../components/LogoutButton';
import { TermsLabel } from '../components/TermsLabel';
import { TERMS_ERROR } from '../profile-validation';
import { useAuth } from '../useAuth';
import styles from './CompleteProfilePage.module.css';

/**
 * Aceite de quem já fez o primeiro acesso, ou aceitou uma versão antiga (#418). Ao reler a
 * sessão sem pendência, o guard `RequireTermsPending` leva para a área do perfil.
 */
export function TermsAcceptancePage() {
  const { user, refresh } = useAuth();
  const checkbox = useRef<HTMLInputElement>(null);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string>();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    if (!accepted) {
      setError(TERMS_ERROR);
      checkbox.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await acceptTerms(user?.termsVersion ?? '');
      await refresh();
    } catch (failure) {
      setSubmitError(getProfileErrorMessage(failure));
      // Os termos mudaram: relê a versão atual e pede a marcação de novo.
      if (getFieldErrors(failure).accepted_terms_version) {
        setAccepted(false);
        await refresh();
      }
      setSubmitting(false);
    }
  }

  return (
    <section className={styles.card} aria-labelledby="terms-title">
      <div className={styles.header}>
        <h1 id="terms-title">Aceite os termos</h1>
        <p>Para continuar no Desafio X, leia e aceite os documentos abaixo.</p>
      </div>
      <form className={`${styles.form} ${styles.acceptance}`} onSubmit={handleSubmit} noValidate>
        <Checkbox
          ref={checkbox}
          className={styles.terms}
          label={<TermsLabel />}
          checked={accepted}
          error={error}
          onChange={(event) => {
            setAccepted(event.target.checked);
            setError(undefined);
          }}
        />
        {submitError && (
          <p role="alert" className={styles.submitError}>
            {submitError}
          </p>
        )}
        <Button type="submit" size="large" fullWidth loading={submitting}>
          {submitting ? 'Salvando…' : 'Aceitar e continuar'}
        </Button>
      </form>
      <LogoutButton />
    </section>
  );
}
