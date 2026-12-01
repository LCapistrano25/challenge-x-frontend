import { Link } from 'react-router-dom';
import { Alert, ButtonLink, IconAlert, IconCheck, IconLock, Spinner } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';
import { Notice, SetupCard, SetupContext, SetupFooter } from '../components/setup/SetupParts';
import { setupStateView } from '../components/setup/SetupState';
import styles from '../components/setup/Setup.module.css';
import prepare from '../components/setup/Prepare.module.css';
import { selectAdminEdition, useAdminEdition } from '../hooks/useAdminEdition';
import { useEditionReadiness } from '../hooks/useEditionReadiness';
import { useSetupHeader } from '../hooks/useSetupHeader';
import { lockedReason } from '../lib/editions';
import type { ItemState, ReadinessItem } from '../lib/readiness';
import type { AdminEdition } from '../types';

const READY = { isLoading: false, isError: false, error: null, refetch: () => undefined };

function StatusMark({ state }: { state: ItemState }) {
  if (state === 'done')
    return (
      <span className={cn(prepare.status, prepare.done)} role="img" aria-label="Pronto">
        <IconCheck size={16} />
      </span>
    );
  if (state === 'attn')
    return (
      <span className={cn(prepare.status, prepare.attn)} role="img" aria-label="Atenção">
        <IconAlert size={16} />
      </span>
    );
  if (state === 'todo')
    return <span className={cn(prepare.status, prepare.todo)} role="img" aria-label="Pendente" />;
  return (
    <span className={prepare.status} role="img" aria-label="Bloqueado">
      <IconLock size={14} />
    </span>
  );
}

function Row({ item, edition }: { item: ReadinessItem; edition: AdminEdition }) {
  const to = item.to === 'edit' ? `/admin/edicoes/${edition.id}` : item.to;
  return (
    <li className={prepare.row}>
      <StatusMark state={item.state} />
      <div>
        <p className={prepare.title}>
          {item.title}
          {!item.required && item.key === 'rubrics' && (
            <span className={prepare.tag}>Recomendado</span>
          )}
        </p>
        <p className={prepare.detail}>{item.detail}</p>
        {item.dependsOn && <span className={prepare.dep}>Depende de: {item.dependsOn}</span>}
      </div>
      {item.state === 'locked' ? (
        <span className={prepare.detail}>Libera após publicar</span>
      ) : (
        <Link
          className={styles.link}
          to={to}
          onClick={() => selectAdminEdition(edition.id)}
          aria-label={`${item.action}: ${item.title}`}
        >
          {item.action}
        </Link>
      )}
    </li>
  );
}

function Checklist({ edition }: { edition: AdminEdition }) {
  const { isLoading, isError, readiness } = useEditionReadiness(edition);
  if (isLoading) return <Spinner label="Conferindo a edição…" />;
  if (isError || !readiness) {
    return (
      <Alert tone="danger" title="Não foi possível conferir a edição.">
        Recarregue a página para tentar de novo.
      </Alert>
    );
  }
  const setup = edition.status === 'SETUP';
  const percent = Math.round((readiness.done / readiness.total) * 100);

  return (
    <div className={prepare.layout}>
      <div className={prepare.col}>
        <SetupCard
          title="Preparação da edição"
          subtitle="Os itens obrigatórios liberam a publicação do edital. A ordem abaixo é a sugerida."
        >
          <p className={prepare.big}>
            {readiness.done} de {readiness.total} <small>obrigatórios prontos</small>
          </p>
          <div
            className={prepare.bar}
            role="progressbar"
            aria-label="Itens obrigatórios prontos"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <div className={prepare.fill} style={{ width: `${percent}%` }} />
          </div>
        </SetupCard>

        {readiness.groups.map((group) => (
          <SetupCard
            key={group.title}
            title={group.title}
            subtitle={`${group.items.filter((item) => item.state === 'done').length} de ${group.items.length} prontos`}
          >
            <ul className={prepare.rows}>
              {group.items.map((item) => (
                <Row key={item.key} item={item} edition={edition} />
              ))}
            </ul>
          </SetupCard>
        ))}
      </div>

      <div className={prepare.col}>
        <SetupCard
          title={setup ? 'Para publicar o edital' : 'Edital'}
          subtitle={
            setup
              ? readiness.ready
                ? 'Tudo pronto. Confira e publique.'
                : `Faltam ${readiness.blockers.length} pendências obrigatórias.`
              : undefined
          }
        >
          {setup ? (
            <>
              <ul className={prepare.blockers}>
                {readiness.blockers.map((blocker) => (
                  <li key={blocker.title}>
                    <strong>{blocker.title}</strong>
                    <span className={prepare.detail}>{blocker.text}</span>
                  </li>
                ))}
              </ul>
              <p className={prepare.detail}>O PDF do edital é enviado na hora de publicar.</p>
              <ButtonLink
                to={`/admin/edicoes/${edition.id}`}
                variant={readiness.ready ? 'primary' : 'secondary'}
                onClick={() => selectAdminEdition(edition.id)}
              >
                {readiness.ready ? 'Ir para a publicação' : 'Abrir dados da edição'}
              </ButtonLink>
            </>
          ) : (
            <Notice tone="info" title="Edital já publicado">
              {lockedReason(edition)}
            </Notice>
          )}
        </SetupCard>
        {setup && (
          <Notice tone="warning" title="Ao publicar, estes itens congelam">
            Etapas, pontuação, critérios por etapa e limites de equipe passam a ser só consulta.
          </Notice>
        )}
      </div>
    </div>
  );
}

/** Lista de preparação da edição: o que falta para publicar o edital, na ordem sugerida. */
export function PrepareEditionPage() {
  useSetupHeader('Preparar edição', 'EDIÇÕES');
  const editionState = useAdminEdition();
  const { edition } = editionState;
  const blocked = setupStateView(editionState, READY);

  return (
    <div className={styles.page}>
      <SetupContext
        crumbs={[{ label: 'Início', to: '/admin' }, { label: 'Preparar edição' }]}
        description="Veja o que falta configurar antes de publicar o edital da edição."
      />
      {blocked ?? (edition && <Checklist key={edition.id} edition={edition} />)}
      <SetupFooter edition={edition} />
    </div>
  );
}
