import { useState } from 'react';
import { Button, ConfirmDialog, EmptyState, notify } from '@/shared/ui';
import { Notice, SetupCard, SetupContext, SetupFooter } from '../components/setup/SetupParts';
import styles from '../components/setup/Setup.module.css';
import { setupStateView } from '../components/setup/SetupState';
import { useAdminEdition } from '../hooks/useAdminEdition';
import { useResults, useResultsAction } from '../hooks/useFinalPhase';
import { useSetupHeader } from '../hooks/useSetupHeader';
import type { ResultsAction } from '../api/final-phase.api';
import { formatDateTime } from '../lib/editions';
import { describeSetupError } from '../lib/errors';
import { formatPoints } from '../lib/score';
import { EXCLUSION_LABEL, groupByCourse, podiumByCategory } from '../lib/results';
import type { EditionResults } from '../types';

const SUCCESS: Record<ResultsAction['step'], string> = {
  calculate: 'Notas finais calculadas.',
  finalists: 'Finalistas salvos.',
  awards: 'Pódio calculado.',
  homologate: 'Resultado homologado.',
};

/** Resultado da edição: calcular → finalistas → pódio → homologar (RF15). */
export function ResultsPage() {
  useSetupHeader('Resultado da edição', 'AVALIAÇÕES');
  const editionState = useAdminEdition();
  const { edition } = editionState;
  const query = useResults(edition?.id);
  const blocked = setupStateView(editionState, {
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  });

  return (
    <div className={styles.page}>
      <SetupContext
        crumbs={[{ label: 'Início', to: '/admin' }, { label: 'Resultado' }]}
        description="Calcule as notas, escolha os finalistas, monte o pódio e homologue."
      />
      {blocked ??
        (edition && (
          <Flow
            key={edition.id}
            editionId={edition.id}
            closed={edition.status === 'CLOSED'}
            data={query.data ?? null}
          />
        ))}
      <SetupFooter edition={edition} />
    </div>
  );
}

function emptyRanking(data: EditionResults | null) {
  if (data?.excluded.length) {
    return {
      title: 'Nenhum projeto entrou no ranking',
      description: 'Veja abaixo o motivo de cada projeto ter ficado de fora.',
    };
  }
  return {
    title: data ? 'Resultado ainda não calculado' : 'Nada para mostrar ainda',
    description: 'Calcule o resultado quando as notas das etapas estiverem lançadas.',
  };
}

function Flow({
  editionId,
  closed,
  data,
}: {
  editionId: number;
  closed: boolean;
  /** `null`: o servidor não tem a consulta e nenhuma ação rodou nesta visita. */
  data: EditionResults | null;
}) {
  const action = useResultsAction(editionId);
  // Marcações ainda não salvas; `null` = o que o servidor devolveu.
  const [selection, setSelection] = useState<Set<number> | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  // Fica verdadeiro quando a consulta respondeu 404 ao abrir a tela.
  const [unavailable] = useState(data === null);

  const rows = data?.results ?? [];
  const excluded = data?.excluded ?? [];
  const approved = Boolean(data?.approved_at);
  const locked = closed || approved || action.isPending;
  const finalists = new Set(rows.filter((r) => r.finalist).map((r) => r.project.id));
  const checked = selection ?? finalists;
  const podium = podiumByCategory(rows);
  // Sem a consulta, as ações do passo seguinte ficam liberadas e a API decide.
  const missing = data !== null && rows.length === 0;

  async function run(next: ResultsAction) {
    setSubmitError(null);
    try {
      await action.mutateAsync(next);
      setSelection(null);
      notify.success(SUCCESS[next.step]);
    } catch (error) {
      setSubmitError(describeSetupError(error, 'Não foi possível concluir a ação.'));
    }
  }

  function toggle(projectId: number) {
    const next = new Set(checked);
    if (!next.delete(projectId)) next.add(projectId);
    setSelection(next);
  }

  return (
    <>
      {unavailable && (
        <Notice tone="info" title="Consulta do resultado ainda indisponível">
          O servidor só devolve o resultado ao executar uma ação. Ao recarregar a página, calcule de
          novo para vê-lo.
        </Notice>
      )}
      {data?.approved_at && (
        <Notice tone="success" title="Resultado homologado">
          Em {formatDateTime(data.approved_at)}. O resultado não muda mais.
        </Notice>
      )}
      {closed && !approved && (
        <Notice tone="info" title="Edição encerrada">
          O resultado está disponível somente para consulta.
        </Notice>
      )}
      {submitError && (
        <Notice tone="danger" title="Ação não concluída">
          {submitError}
        </Notice>
      )}

      <SetupCard
        title="Classificação por curso"
        subtitle="Nota final de 0 a 10, somando as etapas de entrega."
        aside={
          <Button disabled={locked} onClick={() => void run({ step: 'calculate' })}>
            Calcular resultado
          </Button>
        }
      >
        {rows.length === 0 ? (
          <EmptyState {...emptyRanking(data)} />
        ) : (
          groupByCourse(rows).map(({ course, rows: courseRows }) => (
            <div key={course.id} className={styles.tableWrap}>
              <table className={styles.table}>
                <caption className={styles.cardSubtitle}>{course.name}</caption>
                <thead>
                  <tr>
                    <th scope="col">Finalista</th>
                    <th scope="col">Posição</th>
                    <th scope="col">Projeto</th>
                    <th scope="col">Equipe</th>
                    <th scope="col">Categoria</th>
                    <th scope="col">Nota final</th>
                    <th scope="col">Na categoria</th>
                  </tr>
                </thead>
                <tbody>
                  {courseRows.map((r) => (
                    <tr key={r.project.id}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Finalista: ${r.project.title}`}
                          checked={checked.has(r.project.id)}
                          disabled={locked}
                          onChange={() => toggle(r.project.id)}
                        />
                      </td>
                      <td>{r.course_rank}º</td>
                      <td>{r.project.title}</td>
                      <td>{r.team.name}</td>
                      <td>{r.category?.name ?? '—'}</td>
                      <td>{formatPoints(Number(r.final_score))}</td>
                      <td>{r.category_rank ? `${r.category_rank}º` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))
        )}
        <div className={styles.actions}>
          <span className={styles.actionsHint}>
            {selection ? 'Há marcações não salvas.' : `${finalists.size} finalistas salvos.`}
          </span>
          <div className={styles.buttons}>
            <Button
              variant="secondary"
              disabled={locked || missing}
              onClick={() => void run({ step: 'finalists' })}
            >
              3 primeiros de cada curso
            </Button>
            <Button
              disabled={locked || !selection || selection.size === 0}
              onClick={() => void run({ step: 'finalists', projectIds: [...checked] })}
            >
              Salvar finalistas ({checked.size})
            </Button>
          </div>
        </div>
      </SetupCard>

      {excluded.length > 0 && (
        <SetupCard title="Fora do ranking" subtitle="Projetos que não receberam nota final.">
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Projeto</th>
                  <th scope="col">Motivo</th>
                </tr>
              </thead>
              <tbody>
                {excluded.map((item) => (
                  <tr key={item.project_id}>
                    {/* O contrato devolve só os ids dos excluídos. */}
                    <td>Projeto nº {item.project_id}</td>
                    <td>{EXCLUSION_LABEL[item.reason]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SetupCard>
      )}

      <SetupCard
        title="Pódio por categoria"
        subtitle="1º a 3º entre os finalistas avaliados pela banca externa."
        aside={
          <Button disabled={locked || missing} onClick={() => void run({ step: 'awards' })}>
            Calcular pódio
          </Button>
        }
      >
        {podium.length === 0 ? (
          <EmptyState
            title="Pódio ainda não calculado"
            description="Disponível depois das avaliações externas dos finalistas."
          />
        ) : (
          podium.map(({ category, rows: winners }) => (
            <div key={category.id}>
              <h3 className={styles.cardSubtitle}>{category.name}</h3>
              <ol>
                {winners.map((r) => (
                  <li key={r.project.id}>
                    {r.award}º • {r.project.title} ({r.team.name})
                  </li>
                ))}
              </ol>
            </div>
          ))
        )}
        <div className={styles.actions}>
          <span className={styles.actionsHint}>A homologação é definitiva.</span>
          <div className={styles.buttons}>
            <Button disabled={locked || missing} onClick={() => setConfirming(true)}>
              Homologar resultado
            </Button>
          </div>
        </div>
      </SetupCard>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Homologar o resultado?"
        description="Depois da homologação, notas, finalistas e pódio não mudam mais."
        confirmLabel="Homologar"
        tone="danger"
        loading={action.isPending}
        onConfirm={() => {
          setConfirming(false);
          void run({ step: 'homologate' });
        }}
      />
    </>
  );
}
