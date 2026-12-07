import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { useParams } from 'react-router-dom';
import {
  ProjectHistory,
  formatDeadline,
  isStructuredItem,
  useProjectDeliverables,
} from '@/features/projects';
import { getApiError } from '@/shared/lib/api-error';
import { usePageHeader } from '@/shared/lib/page-header';
import {
  Alert,
  Button,
  ButtonLink,
  ConfirmDialog,
  IconCheckCircle,
  Spinner,
  Textarea,
  notify,
} from '@/shared/ui';
import { EvaluationRubric } from '../components/EvaluationRubric';
import { StatusBadge } from '../components/StatusBadge';
import { SubmittedMaterial } from '../components/SubmittedMaterial';
import { useSaveStageEvaluation, useStageEvaluation } from '../hooks/useDeliveryEvaluation';
import {
  shownVersion,
  formatScore,
  formatTotal,
  initialValues,
  maxTotal,
  stageGrade,
  toEvaluationWrite,
  totalScore,
  validateScores,
} from '../lib/evaluation';
import type { EvaluationForm } from '../types';
import styles from './DeliveryEvaluationPage.module.css';

const DASHBOARD_PATH = '/professor';
const NOT_ASSIGNED = 'Este projeto não está atribuído a você.';
const FEEDBACK_LIMIT = 2000;

type View = 'auto' | 'published' | 'details';

/** Máximo da etapa pelo contrato; a soma dos critérios só cobre etapa sem `max_score`. */
const maxOf = (form: EvaluationForm) => Number(form.stage.max_score) || maxTotal(form.criteria);
/** `Evaluation.total` é a soma dos pontos; a tela mostra a nota proporcional ao valor da etapa. */
const gradeOf = (form: EvaluationForm, points: number) =>
  stageGrade(points, form.criteria, maxOf(form));

/**
 * Avaliação da etapa de um projeto (Figma: Professor › Avaliação), RF38.
 * Três estados na mesma rota: preencher e publicar, confirmação e consulta somente leitura.
 */
export function DeliveryEvaluationPage() {
  const params = useParams();
  const projectId = Number(params.projectId) || 0;
  const stageId = Number(params.stageId) || 0;
  const { data, isLoading, isError, error, refetch } = useStageEvaluation(projectId, stageId);
  const deliverables = useProjectDeliverables(projectId || undefined);
  const stage = deliverables.data?.find((item) => item.stage.id === stageId);
  const publish = useSaveStageEvaluation(projectId, stageId);

  const [values, setValues] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [view, setView] = useState<View>('auto');
  const [confirmPublish, setConfirmPublish] = useState(false);
  const startedFor = useRef<string | null>(null);

  // Preenche o formulário uma vez por etapa (notas e comentário já salvos, se houver).
  useEffect(() => {
    if (!data) return;
    const key = `${data.project.id}-${data.stage.id}`;
    if (startedFor.current === key) return;
    startedFor.current = key;
    setValues(initialValues(data));
    setFeedback(data.evaluation?.comment ?? '');
    setView('auto');
  }, [data]);

  const published = view === 'published';
  usePageHeader(
    published ? 'Avaliação publicada com sucesso' : 'Avaliação da Entrega',
    data ? `Acompanhamento do curso / ${data.project.title} / ${data.stage.name}` : undefined,
  );

  if (isLoading) return <Spinner label="Carregando a entrega…" />;
  if (isError || !data) {
    // 403 teacher_not_in_course: para o professor, é uma etapa que não é dos cursos dele.
    const apiError = getApiError(error);
    const notAssigned = apiError?.code === 'teacher_not_assigned';
    const notFound = apiError?.status === 404 || apiError?.status === 403;
    return (
      <Alert
        tone="danger"
        title={
          notAssigned
            ? 'Projeto não atribuído'
            : notFound
              ? 'Entrega não encontrada'
              : 'Não foi possível carregar a entrega'
        }
        action={
          notFound ? (
            <ButtonLink to={DASHBOARD_PATH} size="small" variant="secondary">
              Voltar ao painel
            </ButtonLink>
          ) : (
            <Button size="small" variant="secondary" onClick={() => void refetch()}>
              Tentar de novo
            </Button>
          )
        }
      >
        {notAssigned
          ? NOT_ASSIGNED
          : notFound
            ? 'Ela pode ter sido removida ou não pertence aos seus cursos.'
            : 'Verifique sua conexão e tente novamente.'}
      </Alert>
    );
  }

  const evaluated = data.evaluation?.status === 'FINALIZED';
  const readOnly = view === 'details' || (view === 'auto' && evaluated);
  const max = maxOf(data);
  const points = readOnly ? Number(data.evaluation?.total ?? 0) : totalScore(data.criteria, values);
  const total = gradeOf(data, points);

  function handleScore(criterionId: string, value: string) {
    setValues((current) => ({ ...current, [criterionId]: value }));
    setErrors((current) => ({ ...current, [criterionId]: '' }));
  }

  /** Mostra os erros das notas e diz se dá para salvar com esse status. */
  function checkScores(status: 'DRAFT' | 'FINALIZED') {
    const found = validateScores(data!.criteria, values);
    // Rascunho aceita critério em branco, mas não nota inválida.
    if (status === 'DRAFT') {
      for (const key of Object.keys(found)) if (!values[key]?.trim()) delete found[key];
    }
    setErrors(found);
    return Object.keys(found).length === 0;
  }

  async function save(status: 'DRAFT' | 'FINALIZED') {
    setSubmitError(null);
    if (!checkScores(status)) return;

    try {
      await publish.mutateAsync(toEvaluationWrite(data!.criteria, values, feedback, status));
      if (status === 'DRAFT') notify.success('Rascunho salvo.');
      else setView('published');
    } catch (err) {
      const apiError = getApiError(err);
      const details = apiError?.details as { team?: unknown; stage?: string[] } | null | undefined;
      setSubmitError(
        apiError?.code === 'teacher_not_assigned'
          ? NOT_ASSIGNED
          : details?.team
            ? 'A equipe está desclassificada ou desfeita e não pode ser avaliada.'
            : (details?.stage?.[0] ??
              apiError?.message ??
              'Não foi possível salvar a avaliação. Tente novamente.'),
      );
    }
  }

  // Publicar é definitivo: com as notas válidas, confirma antes de enviar.
  function handlePublish(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    if (checkScores('FINALIZED')) setConfirmPublish(true);
  }

  return (
    <div className={styles.page}>
      <div className={styles.context}>
        <div>
          <h2>{data.project.title}</h2>
          <p>
            {data.stage.name}
            {stage && ` • Prazo: ${formatDeadline(stage.team_ends_at)}`} • Nota máxima:{' '}
            {formatScore(max)}
          </p>
        </div>
        <StatusBadge status={published || evaluated ? 'EVALUATED' : 'PENDING_EVALUATION'} />
      </div>

      {published ? (
        <PublishedSummary form={data} onSeeDetails={() => setView('details')} />
      ) : (
        // Canvas e SWOT precisam da largura toda: a rubrica desce.
        <div
          className={
            shownVersion(stage)?.items.some(isStructuredItem) ? styles.stacked : styles.columns
          }
        >
          <SubmittedMaterial
            stage={stage}
            isLoading={deliverables.isLoading}
            isError={deliverables.isError}
          />
          <form className={styles.panel} onSubmit={handlePublish} noValidate>
            <div className={styles.panelHeader}>
              <h2>Rubrica da etapa</h2>
              <span className={styles.pill}>{readOnly ? 'Concluído' : 'Rascunho'}</span>
            </div>
            <p className={styles.hint}>
              Preencha uma nota entre 0 e o máximo de cada critério. O total é proporcional ao valor
              da etapa.
            </p>
            <EvaluationRubric
              criteria={data.criteria}
              values={values}
              errors={errors}
              readOnly={readOnly}
              onChange={handleScore}
            />
            <div className={styles.total}>
              <span>Total da avaliação</span>
              <strong aria-live="polite">{formatTotal(total, max)}</strong>
            </div>
            {readOnly ? (
              <div>
                <p className={styles.hint}>Feedback textual à equipe</p>
                <p className={styles.feedbackText}>
                  {data.evaluation?.comment || 'Sem feedback textual.'}
                </p>
              </div>
            ) : (
              <Textarea
                label="Feedback textual à equipe"
                value={feedback}
                maxLength={FEEDBACK_LIMIT}
                onChange={(event) => setFeedback(event.target.value)}
              />
            )}
            {!readOnly && (
              <p className={`${styles.hint} ${styles.caption}`}>
                Ao publicar, a avaliação fica definitiva (não pode ser alterada) e a entrega passa
                para Avaliado.
              </p>
            )}
            {submitError && (
              <p role="alert" className={styles.submitError}>
                {submitError}
              </p>
            )}
            <div className={styles.actions}>
              <ButtonLink to={DASHBOARD_PATH} variant="secondary">
                Voltar ao painel
              </ButtonLink>
              {!readOnly && (
                <>
                  <Button
                    variant="secondary"
                    disabled={publish.isPending}
                    onClick={() => void save('DRAFT')}
                  >
                    Salvar rascunho
                  </Button>
                  <Button type="submit" loading={publish.isPending}>
                    {publish.isPending ? 'Publicando…' : 'Publicar avaliação'}
                  </Button>
                </>
              )}
            </div>
          </form>
        </div>
      )}

      <ProjectHistory projectId={data.project.id} />

      <ConfirmDialog
        open={confirmPublish}
        onOpenChange={setConfirmPublish}
        title="Publicar a avaliação?"
        description="Depois de publicada, a avaliação fica definitiva e não pode mais ser alterada."
        confirmLabel="Publicar"
        onConfirm={() => {
          setConfirmPublish(false);
          void save('FINALIZED');
        }}
      />

      <p className={styles.footer}>Desafio X / Área docente / Avaliação da entrega</p>
    </div>
  );
}

function PublishedSummary({
  form,
  onSeeDetails,
}: {
  form: EvaluationForm;
  onSeeDetails: () => void;
}) {
  const max = maxOf(form);
  return (
    <>
      <section className={styles.success} aria-labelledby="published-title">
        <div className={styles.successHeader}>
          <span className={styles.successIcon}>
            <IconCheckCircle size={28} aria-hidden="true" />
          </span>
          <div>
            <h2 id="published-title">Avaliação publicada com sucesso</h2>
            <p>A nota e o feedback foram registrados e entram na nota da equipe nesta etapa.</p>
          </div>
        </div>
        <dl className={styles.summary}>
          <div>
            <dt>Projeto</dt>
            <dd>{form.project.title}</dd>
          </div>
          <div>
            <dt>Etapa</dt>
            <dd>{form.stage.name}</dd>
          </div>
          <div>
            <dt>Nota publicada</dt>
            <dd>{formatTotal(gradeOf(form, Number(form.evaluation?.total ?? 0)), max)}</dd>
          </div>
          <div>
            <dt>Feedback</dt>
            <dd>{form.evaluation?.comment ? 'Enviado para a equipe' : 'Sem feedback textual'}</dd>
          </div>
        </dl>
        <div className={styles.next}>
          <p>Próximo passo</p>
          <p>Retorne ao painel de avaliações para acompanhar as próximas etapas do projeto.</p>
        </div>
      </section>
      <div className={styles.actions}>
        <ButtonLink to={DASHBOARD_PATH} variant="secondary">
          Voltar ao painel
        </ButtonLink>
        <Button onClick={onSeeDetails}>Ver detalhes da entrega</Button>
      </div>
    </>
  );
}
