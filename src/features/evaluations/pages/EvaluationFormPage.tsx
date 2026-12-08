import { useState, type FormEvent, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { getApiError } from '@/shared/lib/api-error';
import { usePageHeader } from '@/shared/lib/page-header';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Checkbox,
  IconCheck,
  Spinner,
  Textarea,
  TextField,
  notify,
  CourseLabel,
} from '@/shared/ui';
import { FinalQueryError } from '../components/FinalQueryError';
import { useFinalEvaluation, useSaveFinalEvaluation } from '../hooks/useFinalEvaluation';
import {
  answersFrom,
  finalistPath,
  normalizeScore,
  toFinalEvaluationWrite,
  validateAnswers,
  type FinalAnswers,
} from '../lib/final-evaluation';
import type { FinalEvaluationForm, FinalQuestion } from '../types';
import styles from '../components/FinalEvaluation.module.css';

const byOrder = (a: FinalQuestion, b: FinalQuestion) => a.order - b.order;
const fmt = (value: number) => value.toLocaleString('pt-BR');
const maxOf = (q: FinalQuestion) => Number(q.max_score ?? 0);

/** Soma das notas (só perguntas SCORE) e o máximo configurado no formulário. */
function totals(questions: FinalQuestion[], answers: FinalAnswers) {
  const scored = questions.filter((q) => q.kind === 'SCORE');
  const values = scored.map((q) => Number(normalizeScore(answers[q.id] ?? '')) || 0);
  return {
    sum: values.reduce((a, b) => a + b, 0),
    max: scored.reduce((a, q) => a + maxOf(q), 0),
    hasScores: scored.length > 0,
    filled: questions.filter((q) => (answers[q.id] ?? '').trim()).length,
  };
}

/** Texto exibido para a resposta na revisão e na avaliação publicada. */
function answerText(q: FinalQuestion, raw: string | undefined) {
  if (!raw?.trim()) return '—';
  return q.kind === 'SCORE' ? `${fmt(Number(normalizeScore(raw)))} / ${fmt(maxOf(q))} pontos` : raw;
}

/**
 * Formulário de avaliação final do avaliador externo (task #18, RF43, Figma: 06 - Avaliador ›
 * "Avaliar projeto finalista", "Revisão da avaliação" e "Avaliação publicada com sucesso").
 * Duas etapas: preencher (rascunho PENDING a qualquer momento) e revisar e confirmar (EVALUATED,
 * definitivo). Depois de enviada, a avaliação abre só para leitura ("Ver avaliação").
 * Fontes: GET e PUT /api/evaluator/finalists/{project_id}/final-evaluation (PUT PROPOSTO, P-30).
 */
export function EvaluationFormPage() {
  usePageHeader('Avaliar projeto finalista', 'Responda o formulário da etapa final.');
  const projectId = Number(useParams().projectId);
  const detail = useFinalEvaluation(projectId);
  const [sent, setSent] = useState(false);

  if (detail.isLoading) return <Spinner label="Carregando o formulário..." />;

  if (!detail.data) {
    return (
      <FinalQueryError
        error={detail.error}
        what="o formulário de avaliação"
        onRetry={() => void detail.refetch()}
      />
    );
  }

  if (sent) return <SentConfirmation data={detail.data} />;

  return detail.data.evaluation?.status === 'EVALUATED' ? (
    <PublishedEvaluation data={detail.data} />
  ) : (
    <EvaluationForm
      key={detail.data.evaluation?.id ?? 'new'}
      data={detail.data}
      onSent={() => setSent(true)}
    />
  );
}

function Eyebrow({ data }: { data: FinalEvaluationForm }) {
  const { edition } = data.project;
  return (
    <p className={styles.eyebrow}>
      Avaliador externo · Edição {edition.year}.{edition.semester}
    </p>
  );
}

function Steps({ step }: { step: 1 | 2 }) {
  return (
    <ol className={styles.steps} aria-label="Etapas da avaliação">
      <li
        className={`${styles.step} ${step === 1 ? styles.stepCurrent : styles.stepDone}`}
        aria-current={step === 1 ? 'step' : undefined}
      >
        {step === 1 ? '1 · Preencher avaliação' : '✓ Preenchimento concluído'}
      </li>
      <li
        className={`${styles.step} ${step === 2 ? styles.stepCurrent : ''}`}
        aria-current={step === 2 ? 'step' : undefined}
      >
        2 · Revisar e confirmar
      </li>
    </ol>
  );
}

function SummaryCard({
  title,
  questions,
  answers,
  footer,
}: {
  title: string;
  questions: FinalQuestion[];
  answers: FinalAnswers;
  footer?: ReactNode;
}) {
  const { sum, max, hasScores, filled } = totals(questions, answers);
  return (
    <section className={styles.summaryCard} aria-labelledby="summary-title">
      <h3 id="summary-title" className={styles.title}>
        {title}
      </h3>
      {hasScores && (
        <p className={styles.score}>
          {fmt(sum)} / {fmt(max)} pontos
        </p>
      )}
      <p className={styles.muted}>
        {filled} de {questions.length} perguntas preenchidas.
      </p>
      {footer}
    </section>
  );
}

function ProjectCard({ data }: { data: FinalEvaluationForm }) {
  const { project } = data;
  return (
    <section className={styles.card} aria-label="Projeto avaliado">
      <Badge tone="brand">ODS {project.sdg.number}</Badge>
      <h3 className={styles.title}>{project.title}</h3>
      <p className={styles.muted}>
        {project.sdg.title} · <CourseLabel name={project.course.name} />
      </p>
      <ButtonLink
        to={finalistPath(project.id)}
        variant="ghost"
        size="small"
        className={styles.back}
      >
        Ver projeto
      </ButtonLink>
    </section>
  );
}

/** Respostas em cartões, usadas na revisão e na avaliação publicada. */
function AnswerCards({
  questions,
  answers,
  comment,
}: {
  questions: FinalQuestion[];
  answers: FinalAnswers;
  comment: string | null;
}) {
  return (
    <div className={styles.stack}>
      {questions.map((q) => (
        <section key={q.id} className={styles.card} aria-label={q.prompt}>
          <div className={styles.questionHead}>
            <h3 className={styles.title}>{q.prompt}</h3>
            {q.kind === 'SCORE' && <Badge tone="brand">{answerText(q, answers[q.id])}</Badge>}
          </div>
          {q.kind !== 'SCORE' && <p className={styles.text}>{answerText(q, answers[q.id])}</p>}
        </section>
      ))}
      {comment?.trim() && (
        <section className={styles.card} aria-label="Feedback geral à equipe">
          <h3 className={styles.title}>Feedback geral à equipe</h3>
          <p className={styles.text}>{comment}</p>
        </section>
      )}
    </div>
  );
}

function EvaluationForm({ data, onSent }: { data: FinalEvaluationForm; onSent: () => void }) {
  const questions = [...data.form.questions].sort(byOrder);
  const [answers, setAnswers] = useState<FinalAnswers>(() => answersFrom(data.evaluation));
  const [comment, setComment] = useState(data.evaluation?.comment ?? '');
  const [commentError, setCommentError] = useState<string>();
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [step, setStep] = useState<1 | 2>(1);
  const [confirmed, setConfirmed] = useState(false);
  const save = useSaveFinalEvaluation(data.project.id);
  const apiError = save.error ? getApiError(save.error) : null;
  const { sum, max, hasScores } = totals(questions, answers);

  const saveDraft = () => {
    const found = validateAnswers(questions, answers, false);
    setErrors(found);
    if (Object.keys(found).length > 0) return focusFirst(found);
    save.mutate(toFinalEvaluationWrite(questions, answers, comment, false), {
      onSuccess: () => notify.success('Rascunho salvo.'),
    });
  };

  const focusFirst = (found: Record<number, string>) => {
    const first = questions.find((q) => found[q.id]);
    if (first) document.getElementById(`question-${first.id}`)?.focus();
  };

  const goToReview = (event: FormEvent) => {
    event.preventDefault();
    const found = validateAnswers(questions, answers, true);
    setErrors(found);
    // Sem parecer a API recusa a finalização (400 em `comment`).
    setCommentError(comment.trim() ? undefined : 'Escreva o parecer final.');
    if (Object.keys(found).length > 0) return focusFirst(found);
    if (!comment.trim()) return document.getElementById('final-comment')?.focus();
    save.reset();
    setConfirmed(false);
    setStep(2);
    window.scrollTo(0, 0);
  };

  const send = () =>
    save.mutate(toFinalEvaluationWrite(questions, answers, comment, true), { onSuccess: onSent });

  const setAnswer = (id: number, value: string) => setAnswers((old) => ({ ...old, [id]: value }));

  const saveError = save.isError && (
    <Alert tone="danger" title="Não foi possível salvar a avaliação.">
      {apiError?.message ?? 'Verifique sua conexão e tente novamente.'}
    </Alert>
  );

  if (step === 2) {
    return (
      <div className={`page-flush ${styles.page}`}>
        <Button variant="ghost" className={styles.back} onClick={() => setStep(1)}>
          ← Voltar ao formulário
        </Button>
        <Eyebrow data={data} />
        <h2 className={styles.title}>Revisão da avaliação</h2>
        <p className={styles.muted}>{data.project.title} · Confira os dados antes de enviar.</p>
        <Steps step={2} />

        <div className={styles.columns}>
          <AnswerCards questions={questions} answers={answers} comment={comment} />

          <div className={styles.stack}>
            <SummaryCard title="Resumo da avaliação" questions={questions} answers={answers} />
            <section className={styles.card} aria-labelledby="confirm-title">
              <h3 id="confirm-title" className={styles.title}>
                Confirme antes de enviar
              </h3>
              <p className={styles.muted}>
                Você está enviando sua avaliação individual do projeto {data.project.title} para a
                etapa final.
              </p>
              <Alert tone="warning" title="Após o envio, não será possível editar">
                Notas e comentários ficarão disponíveis somente para consulta.
              </Alert>
              <Checkbox
                label="Revisei as notas e os pareceres. Confirmo o envio definitivo desta avaliação."
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
              />
              {saveError}
              <Button
                className={styles.fullButton}
                disabled={!confirmed || save.isPending}
                onClick={send}
              >
                Confirmar e enviar avaliação
              </Button>
              <Button
                variant="secondary"
                className={styles.fullButton}
                disabled={save.isPending}
                onClick={() => setStep(1)}
              >
                Voltar e corrigir
              </Button>
              {hasScores && (
                <p className={styles.muted}>
                  O envio registra a pontuação total de {fmt(sum)} / {fmt(max)}.
                </p>
              )}
            </section>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`page-flush ${styles.page}`}>
      <ButtonLink to={finalistPath(data.project.id)} variant="ghost" className={styles.back}>
        ← Voltar ao projeto
      </ButtonLink>
      <Eyebrow data={data} />
      <p className={styles.muted}>
        {data.project.title} · {data.form.title ?? 'Avaliação final'} · Avaliação ainda não enviada
      </p>
      <Steps step={1} />
      <Alert tone="info">
        As notas valem apenas para a premiação e não alteram a nota acadêmica. Campos marcados com *
        são obrigatórios.
      </Alert>

      <form
        className={styles.columns}
        aria-label="Formulário de avaliação"
        onSubmit={goToReview}
        noValidate
      >
        <div className={styles.stack}>
          {questions.length === 0 ? (
            <p className={styles.text}>O formulário não tem perguntas.</p>
          ) : (
            questions.map((q) => (
              // fieldset: o enunciado (legend) dá contexto ao campo "Nota atribuída".
              <fieldset key={q.id} className={styles.card}>
                <legend className={styles.questionHead}>
                  <span className={styles.title}>{q.prompt}</span>
                  {q.kind === 'SCORE' && <Badge tone="brand">Máximo {fmt(maxOf(q))} pontos</Badge>}
                </legend>
                {q.kind === 'TEXT' ? (
                  <Textarea
                    id={`question-${q.id}`}
                    label="Resposta *"
                    value={answers[q.id] ?? ''}
                    error={errors[q.id]}
                    onChange={(event) => setAnswer(q.id, event.target.value)}
                  />
                ) : (
                  <TextField
                    id={`question-${q.id}`}
                    label={q.kind === 'SCORE' ? 'Nota atribuída *' : 'Conceito *'}
                    inputMode={q.kind === 'SCORE' ? 'decimal' : undefined}
                    hint={q.kind === 'SCORE' ? `De 0 a ${fmt(maxOf(q))}` : undefined}
                    value={answers[q.id] ?? ''}
                    error={errors[q.id]}
                    onChange={(event) => setAnswer(q.id, event.target.value)}
                  />
                )}
              </fieldset>
            ))
          )}

          <section className={styles.card} aria-labelledby="feedback-title">
            <h3 id="feedback-title" className={styles.title}>
              Feedback geral à equipe
            </h3>
            <Textarea
              id="final-comment"
              label="Parecer final *"
              value={comment}
              error={commentError}
              onChange={(event) => {
                setComment(event.target.value);
                setCommentError(undefined);
              }}
            />
          </section>

          {saveError}

          <div className={styles.footerActions}>
            <p className={styles.muted}>
              A avaliação só será enviada após a confirmação na revisão.
            </p>
            <Button type="button" variant="secondary" disabled={save.isPending} onClick={saveDraft}>
              Salvar rascunho
            </Button>
            <Button type="submit" disabled={save.isPending || questions.length === 0}>
              Revisar avaliação
            </Button>
          </div>
        </div>

        <div className={styles.stack}>
          <ProjectCard data={data} />
          <SummaryCard title="Resumo da avaliação" questions={questions} answers={answers} />
          <Alert tone="info" title="Envio em duas etapas">
            Você poderá conferir notas e pareceres antes de confirmar. Após o envio, a avaliação
            será somente leitura.
          </Alert>
        </div>
      </form>
    </div>
  );
}

function SentConfirmation({ data }: { data: FinalEvaluationForm }) {
  return (
    <div className={`page-flush ${styles.page}`}>
      <ButtonLink to="/avaliador" variant="ghost" className={styles.back}>
        ← Voltar aos projetos finalistas
      </ButtonLink>
      <div className={styles.success} role="status">
        <span className={styles.successIcon} aria-hidden="true">
          <IconCheck size={28} />
        </span>
        <h2 className={styles.title}>Avaliação publicada com sucesso</h2>
        <p className={styles.muted}>Sua nota e seu feedback foram registrados.</p>
        <div className={styles.successCard}>
          <h3 className={styles.title}>{data.project.title}</h3>
          <p className={styles.muted}>
            <CourseLabel name={data.project.course.name} /> · {data.form.title ?? 'Avaliação final'}
          </p>
        </div>
        <ButtonLink to="/avaliador">Voltar aos projetos finalistas</ButtonLink>
      </div>
    </div>
  );
}

function PublishedEvaluation({ data }: { data: FinalEvaluationForm }) {
  const evaluation = data.evaluation!;
  const questions = [...data.form.questions].sort(byOrder);
  const answers = answersFrom(evaluation);
  const sentAt = evaluation.finalized_at
    ? new Date(evaluation.finalized_at).toLocaleString('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
      })
    : null;

  return (
    <div className={`page-flush ${styles.page}`}>
      <ButtonLink to="/avaliador/avaliacoes" variant="ghost" className={styles.back}>
        ← Voltar às minhas avaliações
      </ButtonLink>
      <Eyebrow data={data} />
      <h2 className={styles.title}>Ver avaliação</h2>
      <p className={styles.muted}>
        {data.project.title} · {data.form.title ?? 'Avaliação final'}
      </p>
      <Alert tone="success" title="Avaliação publicada · Somente leitura">
        {sentAt ? `Enviada em ${sentAt}. ` : ''}Este registro não pode ser editado pelo avaliador
        externo.
      </Alert>

      <div className={styles.columns}>
        <AnswerCards questions={questions} answers={answers} comment={evaluation.comment} />
        <div className={styles.stack}>
          <SummaryCard
            title="Pontuação publicada"
            questions={questions}
            answers={answers}
            footer={<Badge tone="success">Enviada · somente leitura</Badge>}
          />
          <ButtonLink to={finalistPath(data.project.id)} variant="secondary">
            Consultar projeto
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
