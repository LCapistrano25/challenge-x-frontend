import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  IconCheck,
  Select,
  Textarea,
  TextField,
  notify,
} from '@/shared/ui';
import type { FinalForm, FinalQuestionKind } from '@/features/evaluations';
import { Notice, SetupCard, SetupContext, SetupFooter } from '../components/setup/SetupParts';
import styles from '../components/setup/Setup.module.css';
import own from './FinalFormPage.module.css';
import { setupStateView } from '../components/setup/SetupState';
import { useAdminEdition } from '../hooks/useAdminEdition';
import { useFinalForm, useFinalFormActions } from '../hooks/useFinalPhase';
import { useSetupHeader } from '../hooks/useSetupHeader';
import { describeSetupError } from '../lib/errors';
import { formatPoints, parsePoints, sumPoints } from '../lib/score';
import {
  QUESTION_KIND_OPTIONS,
  formToDraft,
  toFinalFormWrite,
  validateFinalForm,
  type FinalFormDraft,
  type QuestionDraft,
  type QuestionErrors,
} from '../lib/final-form';

const PROMPT_PREVIEW = 60;

/** Nota total possível: soma só as notas máximas válidas das perguntas de nota. */
function totalScore(questions: QuestionDraft[]) {
  const values = questions.flatMap((q) => {
    const max = q.kind === 'SCORE' ? parsePoints(q.maxScore) : null;
    return max === null ? [] : [max];
  });
  return formatPoints(sumPoints(values));
}

function kindLabel(question: QuestionDraft) {
  if (question.kind === 'CONCEPT') return 'Conceito';
  if (question.kind === 'TEXT') return 'Texto';
  const max = parsePoints(question.maxScore);
  return max === null ? 'Nota' : `Nota até ${formatPoints(max)}`;
}

function promptPreview(prompt: string) {
  const text = prompt.trim();
  if (!text) return 'Sem texto';
  return text.length > PROMPT_PREVIEW ? `${text.slice(0, PROMPT_PREVIEW).trimEnd()}…` : text;
}

/** Formulário que os avaliadores externos respondem na etapa final (RF12). */
export function FinalFormPage() {
  useSetupHeader('Avaliação final', 'AVALIAÇÕES');
  const editionState = useAdminEdition();
  const { edition } = editionState;
  const query = useFinalForm(edition?.id);
  // Fica aqui (por posição) para sobreviver ao remonte do Editor depois de salvar.
  const [open, setOpen] = useState({ editionId: edition?.id, index: 0 as number | null });
  const openIndex = open.editionId === edition?.id ? open.index : 0;
  const blocked = setupStateView(editionState, {
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  });

  return (
    <div className={styles.page}>
      <SetupContext
        crumbs={[{ label: 'Início', to: '/admin' }, { label: 'Avaliação final' }]}
        description="Perguntas que a banca externa responde sobre cada projeto finalista."
      />
      {blocked ??
        (edition && (
          <Editor
            // Troca de edição ou gravação: o rascunho recomeça do que está salvo.
            key={`${edition.id}-${JSON.stringify(query.data)}`}
            editionId={edition.id}
            closed={edition.status === 'CLOSED'}
            form={query.data ?? null}
            openIndex={openIndex}
            onOpen={(index) => setOpen({ editionId: edition.id, index })}
          />
        ))}
      <SetupFooter edition={edition} />
    </div>
  );
}

function Editor({
  editionId,
  closed,
  form,
  openIndex,
  onOpen,
}: {
  editionId: number;
  closed: boolean;
  form: FinalForm | null;
  openIndex: number | null;
  onOpen: (index: number | null) => void;
}) {
  const { save, publish } = useFinalFormActions(editionId);
  const [saved] = useState(() => formToDraft(form));
  const [draft, setDraft] = useState<FinalFormDraft>(saved);
  const [errors, setErrors] = useState<QuestionErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  // Só uma pergunta fica aberta por vez (`openIndex`, ao carregar a primeira).
  const promptRef = useRef<HTMLTextAreaElement>(null);
  // Cada pedido de abrir/adicionar soma 1, mesmo que o índice aberto não mude.
  const [focusRequest, setFocusRequest] = useState(0);
  useEffect(() => {
    if (focusRequest > 0) promptRef.current?.focus();
  }, [focusRequest]);
  const openAt = (index: number) => {
    setFocusRequest((n) => n + 1);
    onOpen(index);
  };
  const [removing, setRemoving] = useState<number | null>(null);

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const published = form?.published ?? false;

  function change(questions: QuestionDraft[]) {
    setDraft((current) => ({ ...current, questions }));
    setSubmitError(null);
  }

  const patch = (key: number, values: Partial<QuestionDraft>) =>
    change(draft.questions.map((q) => (q.key === key ? { ...q, ...values } : q)));

  const add = () => {
    const key = Math.max(0, ...draft.questions.map((q) => q.key)) + 1;
    change([...draft.questions, { key, prompt: '', kind: 'SCORE', maxScore: '' }]);
    openAt(draft.questions.length);
  };

  const remove = (key: number) => {
    const index = draft.questions.findIndex((q) => q.key === key);
    const left = draft.questions.length - 1;
    change(draft.questions.filter((q) => q.key !== key));
    setRemoving(null);
    if (openIndex === null) return;
    if (openIndex === index) onOpen(left === 0 ? null : Math.min(index, left - 1));
    else if (openIndex > index) onOpen(openIndex - 1);
  };

  const requestRemove = (question: QuestionDraft) =>
    question.prompt.trim() ? setRemoving(question.key) : remove(question.key);

  const removingIndex = draft.questions.findIndex((q) => q.key === removing);
  const total = totalScore(draft.questions);
  const writtenCount = draft.questions.filter((q) => q.kind !== 'SCORE').length;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending) return;
    const found = validateFinalForm(draft);
    setErrors(found);
    const firstInvalid = draft.questions.findIndex((q) => found[q.key]);
    if (firstInvalid >= 0) {
      onOpen(firstInvalid);
      return;
    }
    try {
      await save.mutateAsync(toFinalFormWrite(draft));
      notify.success('Formulário salvo.');
    } catch (error) {
      setSubmitError(describeSetupError(error, 'Não foi possível salvar o formulário.'));
    }
  }

  async function handlePublish() {
    try {
      await publish.mutateAsync();
      notify.success('Formulário publicado.');
    } catch (error) {
      setSubmitError(describeSetupError(error, 'Não foi possível publicar o formulário.'));
    }
    setConfirming(false);
  }

  return (
    <>
      {published && (
        <Notice tone="success" title="Formulário publicado">
          Os avaliadores já podem avaliar. Depois da primeira resposta, ele não pode mais mudar.
        </Notice>
      )}
      <SetupCard
        as="form"
        onSubmit={handleSubmit}
        noValidate
        title="Perguntas"
        aside={
          <Badge tone={published ? 'success' : 'warning'}>
            {published ? 'Publicado' : 'Rascunho'}
          </Badge>
        }
        subtitle="Nota pede um valor até o máximo; conceito e texto são respostas escritas."
      >
        <div className={styles.fields}>
          <TextField
            label="Título"
            value={draft.title}
            disabled={closed}
            onChange={(event) => setDraft({ ...draft, title: event.target.value })}
          />
          <dl className={own.summary} aria-label="Resumo do formulário" role="group">
            <div>
              <dt>Perguntas</dt>
              <dd>{draft.questions.length}</dd>
            </div>
            <div>
              <dt>Nota total possível</dt>
              <dd>{total}</dd>
            </div>
            <div>
              <dt>Respostas escritas</dt>
              <dd>{writtenCount}</dd>
            </div>
          </dl>
          {draft.questions.length === 0 && (
            <EmptyState
              title="Nenhuma pergunta"
              description="Adicione ao menos uma pergunta para publicar o formulário."
            />
          )}
          {draft.questions.map((question, index) =>
            index !== openIndex ? (
              <button
                key={question.key}
                type="button"
                className={own.collapsed}
                aria-expanded="false"
                onClick={() => openAt(index)}
              >
                <span className={own.collapsedNumber}>Pergunta {index + 1}</span>
                <span className={own.collapsedPrompt}>{promptPreview(question.prompt)}</span>
                <span className={own.collapsedKind}>{kindLabel(question)}</span>
              </button>
            ) : (
              <fieldset
                key={question.key}
                className={`${styles.fields} ${own.open}`}
                disabled={closed}
              >
                <legend className="sr-only">Pergunta {index + 1}</legend>
                <Textarea
                  ref={promptRef}
                  label={`Pergunta ${index + 1} *`}
                  value={question.prompt}
                  error={errors[question.key]?.prompt}
                  onChange={(event) => patch(question.key, { prompt: event.target.value })}
                />
                <div className={styles.row}>
                  <Select
                    label="Tipo de resposta"
                    value={question.kind}
                    options={QUESTION_KIND_OPTIONS}
                    onChange={(event) =>
                      patch(question.key, { kind: event.target.value as FinalQuestionKind })
                    }
                  />
                  {question.kind === 'SCORE' && (
                    <TextField
                      label="Nota máxima *"
                      inputMode="decimal"
                      value={question.maxScore}
                      error={errors[question.key]?.maxScore}
                      onChange={(event) => patch(question.key, { maxScore: event.target.value })}
                    />
                  )}
                </div>
                <div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="small"
                    aria-label={`Remover pergunta ${index + 1}`}
                    onClick={() => requestRemove(question)}
                  >
                    Remover
                  </Button>
                </div>
              </fieldset>
            ),
          )}
        </div>
        {submitError && (
          <p role="alert" className={styles.actionsError}>
            {submitError}
          </p>
        )}
        <div className={styles.actions}>
          {dirty ? (
            <p className={own.status}>Há alterações não salvas. Salve antes de publicar.</p>
          ) : (
            <p className={`${own.status} ${own.saved}`}>
              <IconCheck aria-hidden="true" width={16} height={16} />
              Tudo salvo
            </p>
          )}
          <div className={own.bar}>
            <div>
              <Button type="button" variant="secondary" onClick={add} disabled={closed}>
                Adicionar pergunta
              </Button>
            </div>
            <div className={styles.buttons}>
              {dirty && (
                <Button type="submit" loading={save.isPending} disabled={closed}>
                  Salvar formulário
                </Button>
              )}
              {!published && (
                <Button
                  type="button"
                  onClick={() => setConfirming(true)}
                  disabled={closed || dirty || !form?.questions.length}
                >
                  Publicar formulário
                </Button>
              )}
            </div>
          </div>
        </div>
      </SetupCard>
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Remover a pergunta ${removingIndex + 1}?`}
        description="O enunciado digitado será perdido."
        confirmLabel="Remover"
        onConfirm={() => removing !== null && remove(removing)}
      />
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Publicar o formulário?"
        description={`${draft.questions.length} ${draft.questions.length === 1 ? 'pergunta' : 'perguntas'}, nota total possível ${total}. Depois da primeira resposta, o formulário não pode mais mudar.`}
        confirmLabel="Publicar"
        loading={publish.isPending}
        onConfirm={() => void handlePublish()}
      />
    </>
  );
}
