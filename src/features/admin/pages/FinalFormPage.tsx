import { useState, type FormEvent } from 'react';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Select,
  Textarea,
  TextField,
  notify,
} from '@/shared/ui';
import type { FinalForm, FinalQuestionKind } from '@/features/evaluations';
import { Notice, SetupCard, SetupContext, SetupFooter } from '../components/setup/SetupParts';
import styles from '../components/setup/Setup.module.css';
import { setupStateView } from '../components/setup/SetupState';
import { useAdminEdition } from '../hooks/useAdminEdition';
import { useFinalForm, useFinalFormActions } from '../hooks/useFinalPhase';
import { useSetupHeader } from '../hooks/useSetupHeader';
import { describeSetupError } from '../lib/errors';
import {
  QUESTION_KIND_OPTIONS,
  formToDraft,
  toFinalFormWrite,
  validateFinalForm,
  type FinalFormDraft,
  type QuestionDraft,
  type QuestionErrors,
} from '../lib/final-form';

/** Formulário que os avaliadores externos respondem na etapa final (RF12). */
export function FinalFormPage() {
  useSetupHeader('Avaliação final', 'AVALIAÇÕES');
  const editionState = useAdminEdition();
  const { edition } = editionState;
  const query = useFinalForm(edition?.id);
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
}: {
  editionId: number;
  closed: boolean;
  form: FinalForm | null;
}) {
  const { save, publish } = useFinalFormActions(editionId);
  const [saved] = useState(() => formToDraft(form));
  const [draft, setDraft] = useState<FinalFormDraft>(saved);
  const [errors, setErrors] = useState<QuestionErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const published = form?.published ?? false;

  function change(questions: QuestionDraft[]) {
    setDraft((current) => ({ ...current, questions }));
    setSubmitError(null);
  }

  const patch = (key: number, values: Partial<QuestionDraft>) =>
    change(draft.questions.map((q) => (q.key === key ? { ...q, ...values } : q)));

  const add = () =>
    change([
      ...draft.questions,
      {
        key: Math.max(0, ...draft.questions.map((q) => q.key)) + 1,
        prompt: '',
        kind: 'SCORE',
        maxScore: '',
      },
    ]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending) return;
    const found = validateFinalForm(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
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
        subtitle="Nota pede um valor até o máximo; conceito e texto são respostas escritas."
      >
        <div className={styles.fields}>
          <TextField
            label="Título"
            value={draft.title}
            disabled={closed}
            onChange={(event) => setDraft({ ...draft, title: event.target.value })}
          />
          {draft.questions.length === 0 && (
            <EmptyState
              title="Nenhuma pergunta"
              description="Adicione ao menos uma pergunta para publicar o formulário."
            />
          )}
          {draft.questions.map((question, index) => (
            <fieldset key={question.key} className={styles.fields} disabled={closed}>
              <legend className="sr-only">Pergunta {index + 1}</legend>
              <Textarea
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
                <button
                  type="button"
                  className={styles.link}
                  onClick={() => change(draft.questions.filter((q) => q.key !== question.key))}
                >
                  Remover pergunta {index + 1}
                </button>
              </div>
            </fieldset>
          ))}
        </div>
        {submitError && (
          <p role="alert" className={styles.actionsError}>
            {submitError}
          </p>
        )}
        <div className={styles.actions}>
          <span className={styles.actionsHint}>{dirty ? 'Salve antes de publicar.' : ''}</span>
          <div className={styles.buttons}>
            <Button type="button" variant="secondary" onClick={add} disabled={closed}>
              Adicionar pergunta
            </Button>
            <Button type="submit" loading={save.isPending} disabled={closed || !dirty}>
              Salvar formulário
            </Button>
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
      </SetupCard>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Publicar o formulário?"
        description="A etapa final fica liberada para os avaliadores externos."
        confirmLabel="Publicar"
        loading={publish.isPending}
        onConfirm={() => void handlePublish()}
      />
    </>
  );
}
