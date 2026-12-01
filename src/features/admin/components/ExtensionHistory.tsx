import { useQuery } from '@tanstack/react-query';
import { Alert, IconCalendar } from '@/shared/ui';
import { fetchStageExtensions, fetchTeamExtensions } from '../api/deadlines.api';
import { formatDay, toDateInput } from '../lib/dates';
import teamStyles from '../pages/AdminTeams.module.css';
import styles from './History.module.css';

const day = (iso: string) => formatDay(toDateInput(iso));

const LOAD_ERROR = (
  <Alert tone="danger" title="Não foi possível carregar o histórico de prazos.">
    Recarregue a página para tentar de novo.
  </Alert>
);

/** Adiamentos já gravados na etapa (RF16), do mais recente para o mais antigo. */
export function StageExtensionHistory({ stageId }: { stageId: number }) {
  const { data = [], isError } = useQuery({
    queryKey: ['admin', 'stage-extensions', stageId],
    queryFn: () => fetchStageExtensions(stageId),
  });
  if (isError) return LOAD_ERROR;
  if (data.length === 0) return null;

  return (
    <section className={`${styles.section} ${styles.divided}`} aria-label="Adiamentos anteriores">
      <div className={styles.heading}>
        <strong>Adiamentos anteriores</strong>
        <span className={styles.count}>{data.length}</span>
      </div>
      <ul className={styles.list}>
        {[...data].reverse().map((item) => (
          <li key={item.id} className={styles.item}>
            <span className={styles.dot} aria-hidden="true" />
            <div className={styles.body}>
              <span>
                <s>{day(item.previous_ends_at)}</s> → <strong>{day(item.ends_at)}</strong>
              </span>
              <span className={styles.muted}>{item.reason}</span>
              {item.evaluation_ends_at &&
                item.evaluation_ends_at !== item.previous_evaluation_ends_at && (
                  <span className={styles.muted}>
                    A avaliação passou a terminar em {day(item.evaluation_ends_at)}.
                  </span>
                )}
            </div>
            <span className={styles.muted}>Em {day(item.granted_at)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Prorrogações concedidas só a esta equipe (RF16), da mais recente para a mais antiga. */
export function TeamExtensionHistory({
  teamId,
  stages,
}: {
  teamId: number;
  stages: { id: number; name: string }[];
}) {
  const { data = [], isError } = useQuery({
    queryKey: ['admin', 'team-extensions', teamId],
    queryFn: () => fetchTeamExtensions(teamId),
  });
  if (isError) return LOAD_ERROR;
  if (data.length === 0) return null;

  return (
    <section className={teamStyles.card} aria-label="Prorrogações concedidas">
      <div className={styles.heading}>
        <h3 className={teamStyles.cardTitle}>Prorrogações concedidas</h3>
        <span className={styles.count}>{data.length}</span>
      </div>
      <ul className={styles.list}>
        {[...data].reverse().map((item) => (
          <li key={item.id} className={styles.item}>
            <span className={styles.icon}>
              <IconCalendar size={18} aria-hidden="true" />
            </span>
            <div className={styles.body}>
              <span className={styles.line}>
                <strong>{stages.find((s) => s.id === item.stage_id)?.name ?? 'Etapa'}</strong>
                <span className={styles.muted}>novo prazo </span>
                <strong>{day(item.ends_at)}</strong>
              </span>
              <span className={styles.muted}>{item.reason}</span>
            </div>
            <span className={styles.muted}>Concedida em {day(item.granted_at)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
