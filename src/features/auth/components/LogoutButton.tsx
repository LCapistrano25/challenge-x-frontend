import { useState } from 'react';
import { Button } from '@/shared/ui';
import { useAuth } from '../useAuth';
import styles from '../pages/CompleteProfilePage.module.css';

/**
 * Saída das telas sem menu (primeiro acesso e aceite): encerra a sessão sem concluir.
 * Sem sessão, o guard da rota leva ao login.
 */
export function LogoutButton() {
  const { logout } = useAuth();
  const [leaving, setLeaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleClick() {
    setLeaving(true);
    setFailed(false);
    try {
      await logout();
    } catch {
      setFailed(true);
      setLeaving(false);
    }
  }

  return (
    <div className={styles.logout}>
      {failed && (
        <p role="alert" className={styles.submitError}>
          Não foi possível sair. Tente novamente.
        </p>
      )}
      <Button variant="ghost" fullWidth loading={leaving} onClick={() => void handleClick()}>
        Sair
      </Button>
    </div>
  );
}
