import { useState } from 'react';
import { Alert, Button, EmptyState, Select, Spinner, notify } from '@/shared/ui';
import { useSetTiebreak, useTiebreak } from '../hooks/useTiebreak';
import { formatDateTime } from '../lib/editions';
import { describeSetupError, setupErrorCode } from '../lib/errors';
import { moveItem, tiebreakIds } from '../lib/tiebreak';
import { Notice, SetupCard } from './setup/SetupParts';
import setup from './setup/Setup.module.css';
import styles from './Tiebreak.module.css';

const CLOSED_REASON = 'A edição está encerrada e não pode ser alterada.';
const LOCKING_CODES = ['results_already_approved', 'edition_closed'];

/**
 * Desempate da edição: escolhe e ordena os critérios. Vale até a homologação do resultado;
 * depois (409) ou com a edição encerrada, a seção fica só para leitura.
 */
export function TiebreakSection({ editionId, closed }: { editionId: number; closed: boolean }) {
  const query = useTiebreak(editionId);
  const save = useSetTiebreak(editionId);
  const [draft, setDraft] = useState<number[] | null>(null);
  const [lockedReason, setLockedReason] = useState<string | null>(closed ? CLOSED_REASON : null);
  const [recalculated, setRecalculated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toAdd, setToAdd] = useState('');

  if (query.isPending) return <Spinner label="Carregando o desempate…" />;
  if (query.isError) {
    return (
      <Alert
        tone="danger"
        title="Não foi possível carregar o desempate."
        action={
          <Button variant="secondary" size="small" onClick={() => void query.refetch()}>
            Tentar de novo
          </Button>
        }
      >
        Verifique sua conexão e tente novamente.
      </Alert>
    );
  }

  const { criteria, history } = query.data;
  const saved = tiebreakIds(criteria);
  const ids = draft ?? saved;
  const nameOf = (id: number) => criteria.find((item) => item.id === id)?.name ?? '';
  const available = criteria.filter((item) => !ids.includes(item.id));
  const readOnly = lockedReason !== null;
  const changed = ids.join() !== saved.join();

  const update = (next: number[]) => {
    setDraft(next);
    setError(null);
  };

  function submit() {
    save.mutate(ids, {
      onSuccess: (result) => {
        setDraft(null);
        setRecalculated(result.ranking_recalculated);
        notify.success('Desempate salvo.');
      },
      onError: (failure) => {
        const message = describeSetupError(failure, 'Não foi possível salvar o desempate.');
        if (LOCKING_CODES.includes(setupErrorCode(failure) ?? '')) {
          setDraft(null);
          setLockedReason(message);
        } else {
          setError(message);
        }
      },
    });
  }

  return (
    <SetupCard
      title="Desempate"
      subtitle="Critérios usados, nesta ordem, quando duas equipes têm a mesma nota."
    >
      <Notice tone="info" title="Regra do regulamento">
        O regulamento (Art. 24) define o Critério 1 e depois o Critério 4.
      </Notice>
      {readOnly && (
        <Notice tone="warning" title="Somente leitura">
          {lockedReason}
        </Notice>
      )}
      {recalculated && (
        <Notice tone="warning" title="Revise os finalistas">
          Ranking recalculado. Revise os finalistas.
        </Notice>
      )}

      {ids.length === 0 ? (
        <EmptyState
          title="Nenhum critério de desempate."
          description="Sem critério, o empate segue a regra padrão do sistema."
        />
      ) : (
        <ol className={styles.list} aria-label="Ordem do desempate">
          {ids.map((id, index) => (
            <li key={id} className={styles.item}>
              <span className={styles.position} aria-hidden="true">
                {index + 1}º
              </span>
              <span className={styles.name} data-name>
                {nameOf(id)}
              </span>
              {!readOnly && (
                <span className={styles.buttons}>
                  <Button
                    size="small"
                    variant="secondary"
                    disabled={index === 0}
                    aria-label={`Subir ${nameOf(id)}`}
                    onClick={() => update(moveItem(ids, index, -1))}
                  >
                    Subir
                  </Button>
                  <Button
                    size="small"
                    variant="secondary"
                    disabled={index === ids.length - 1}
                    aria-label={`Descer ${nameOf(id)}`}
                    onClick={() => update(moveItem(ids, index, 1))}
                  >
                    Descer
                  </Button>
                  <Button
                    size="small"
                    variant="ghost"
                    aria-label={`Remover ${nameOf(id)}`}
                    onClick={() => update(ids.filter((other) => other !== id))}
                  >
                    Remover
                  </Button>
                </span>
              )}
            </li>
          ))}
        </ol>
      )}

      {!readOnly && (
        <>
          {available.length > 0 && (
            <div className={styles.add}>
              <Select
                label="Adicionar critério"
                placeholder="Escolha um critério"
                value={toAdd}
                options={available.map((item) => ({ value: String(item.id), label: item.name }))}
                onChange={(event) => setToAdd(event.target.value)}
              />
              <Button
                variant="secondary"
                disabled={!toAdd}
                onClick={() => {
                  update([...ids, Number(toAdd)]);
                  setToAdd('');
                }}
              >
                Adicionar
              </Button>
            </div>
          )}
          {error && (
            <p role="alert" className={setup.actionsError}>
              {error}
            </p>
          )}
          <div className={setup.buttons}>
            <Button loading={save.isPending} disabled={!changed} onClick={submit}>
              Salvar desempate
            </Button>
          </div>
        </>
      )}

      <h3 className={setup.cardTitle}>Histórico</h3>
      {history.length === 0 ? (
        <p className={setup.muted}>Nenhuma mudança registrada.</p>
      ) : (
        <ul className={styles.history} aria-label="Histórico do desempate">
          {history.map((entry, index) => (
            <li key={index}>
              <strong>{formatDateTime(entry.created_at)}</strong> · {entry.changed_by.name}:{' '}
              {entry.previous.map((item) => item.name).join(', ') || 'sem desempate'} →{' '}
              {entry.current.map((item) => item.name).join(', ') || 'sem desempate'}
            </li>
          ))}
        </ul>
      )}
    </SetupCard>
  );
}
