import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Alert,
  Button,
  ButtonLink,
  Checkbox,
  ConfirmDialog,
  Select,
  TextField,
  Textarea,
  notify,
} from '@/shared/ui';
import {
  Notice,
  SetupCard,
  SetupContext,
  SetupFooter,
  type Crumb,
} from '../components/setup/SetupParts';
import { ExtensionDialog } from '../components/ExtensionDialog';
import { StageVideosSection } from '../components/StageVideosSection';
import { StageExtensionHistory } from '../components/ExtensionHistory';
import styles from '../components/setup/Setup.module.css';
import { setupStateView } from '../components/setup/SetupState';
import { extendStageDeadline } from '../api/deadlines.api';
import { useAdminEdition } from '../hooks/useAdminEdition';
import { useSetupHeader } from '../hooks/useSetupHeader';
import {
  useCreateStage,
  useEvaluationSetup,
  useStageEdition,
  useUpdateStage,
} from '../hooks/useEvaluationSetup';
import { endOfDayIso, formatDay, formatPeriod, toDateInput } from '../lib/dates';
import { isEditionEditable, lockedReason } from '../lib/editions';
import { describeSetupError } from '../lib/errors';
import { TOTAL_CENTS, formatPoints, pointsLabel, toCents } from '../lib/score';
import {
  FIELD_KIND_LABEL,
  STAGE_KIND_OPTIONS,
  STAGE_STATUS_LABEL,
  STAGE_KIND_LABEL,
  STAGE_DESCRIPTION_LIMIT,
  emptyFieldDraft,
  emptyStageForm,
  formToStagePayload,
  isScoredKind,
  stageDays,
  stagePoints,
  stageStatus,
  stageToForm,
  stagesTotal,
  totalSituation,
  validateStageForm,
  type FieldDraft,
  type StageFormField,
  type StageFormValues,
} from '../lib/stages';
import type { AdminEdition, DeliverableFieldKind, Stage, StageKind } from '../types';

const FIELD_KIND_OPTIONS = (Object.keys(FIELD_KIND_LABEL) as DeliverableFieldKind[]).map(
  (kind) => ({
    value: kind,
    label: FIELD_KIND_LABEL[kind],
  }),
);

const LIST_PATH = '/admin/etapas';
const DATE_FIELDS: StageFormField[] = ['startDay', 'endDay', 'evaluationDay'];

/**
 * Cadastro e edição de etapa (Figma: "Etapas - cadastrar" e "Etapas - editar e prazos").
 * O status não é gravado: decorre das datas da etapa.
 */
export function StageFormPage() {
  const [unsavedVideos, setUnsavedVideos] = useState(false);
  const { stageId } = useParams();
  const editing = stageId !== undefined;
  useSetupHeader(editing ? 'Editar etapa e prazos' : 'Cadastrar etapa', 'ETAPAS');

  const editionState = useAdminEdition();
  const { edition } = editionState;
  const setup = useEvaluationSetup(edition?.id);
  const stage = editing ? setup.stages.find((item) => String(item.id) === stageId) : undefined;

  const finding = useStageEdition(Number(stageId) || undefined);
  const blocked = setupStateView(editionState, {
    ...setup,
    isLoading: setup.isLoading || (editing && !stage && finding),
  });
  const savedDays = stage ? stageDays(stage) : null;
  const crumbs = [
    { label: 'Início', to: '/admin' },
    { label: 'Etapas', to: LIST_PATH },
    { label: editing ? 'Editar etapa e prazos' : 'Cadastrar etapa' },
  ];
  const description =
    stage && savedDays
      ? `${stage.name} • ${stage.order}ª etapa • Configuração salva: ${formatPeriod(
          savedDays.startDay,
          savedDays.endDay,
        )}.`
      : 'Configure os dados e revise a distribuição de pontos antes de salvar.';

  if (blocked || !edition || (editing && !stage)) {
    return (
      <div className={styles.page}>
        <SetupContext crumbs={crumbs} description={description} />
        {blocked ?? (
          <Alert
            tone="danger"
            title="Etapa não encontrada"
            action={
              <ButtonLink to={LIST_PATH} size="small" variant="secondary">
                Voltar às etapas
              </ButtonLink>
            }
          >
            Ela pode ter sido removida ou pertencer a outra edição.
          </Alert>
        )}
        <SetupFooter edition={edition} />
      </div>
    );
  }

  const initial = stage
    ? stageToForm(stage)
    : emptyStageForm(
        Math.max(0, ...setup.stages.map((item) => item.order)) + 1,
        [...setup.stages].sort((a, b) => b.order - a.order)[0],
      );

  return (
    <div className={styles.page}>
      <StageForm
        // Um formulário novo por etapa (e por edição): o rascunho não passa de uma para outra.
        key={`${edition.id}-${stage?.id ?? 'nova'}-${stage?.ends_at ?? ''}-${stage?.evaluation_ends_at ?? ''}`}
        edition={edition}
        setup={setup}
        stage={stage}
        initial={initial}
        crumbs={crumbs}
        description={description}
        unsavedVideos={unsavedVideos}
      />
      {/* Fora do formulário da etapa: salva à parte e não perde o rascunho num adiamento. */}
      {stage && (
        <StageVideosSection
          key={`videos-${stage.id}`}
          stage={stage}
          closed={edition.status === 'CLOSED'}
          onUnsavedChange={setUnsavedVideos}
        />
      )}
      <SetupFooter edition={edition} />
    </div>
  );
}

interface StageFormProps {
  edition: AdminEdition;
  setup: ReturnType<typeof useEvaluationSetup>;
  stage: Stage | undefined;
  initial: StageFormValues;
  crumbs: Crumb[];
  description: string;
  unsavedVideos?: boolean;
}

function StageForm({
  edition,
  setup,
  stage,
  initial,
  crumbs,
  description,
  unsavedVideos = false,
}: StageFormProps) {
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const editing = stage !== undefined;
  const navigate = useNavigate();
  const createStage = useCreateStage(edition.id);
  const updateStage = useUpdateStage();

  const { stages } = setup;
  const others = stages.filter((item) => item.id !== stage?.id);

  const [values, setValues] = useState<StageFormValues>(initial);
  const [saved] = useState<StageFormValues>(initial);
  const [touched, setTouched] = useState<Set<StageFormField>>(new Set());
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [extending, setExtending] = useState(false);
  // Fixado na montagem: o prazo é medido em dias, não precisa acompanhar o relógio.
  const [openedAt] = useState(() => Date.now());
  const extendable =
    stage && edition.status === 'PUBLISHED' && new Date(stage.ends_at).getTime() > openedAt
      ? stage
      : null;

  const editable = isEditionEditable(edition);
  const scored = isScoredKind(values.kind);
  const validation = validateStageForm(values, { others });
  const valid = Object.keys(validation.errors).length === 0;
  const dirty = JSON.stringify(values) !== JSON.stringify(saved);
  const datesDirty = DATE_FIELDS.some((field) => values[field] !== saved[field]);
  const saving = createStage.isPending || updateStage.isPending;

  // As datas dependem umas das outras: mexer em uma revela o erro das demais.
  const datesTouched = DATE_FIELDS.some((field) => touched.has(field));
  const errorFor = (field: StageFormField) =>
    submitted || touched.has(field) || (DATE_FIELDS.includes(field) && datesTouched)
      ? validation.errors[field]
      : undefined;

  function update<K extends StageFormField>(field: K, value: StageFormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setTouched((current) => new Set(current).add(field));
    setSubmitError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    setSubmitError(null);
    if (!valid || saving) return;
    // Salvar volta para a lista e os vídeos têm salvamento próprio: não descartar sem avisar.
    if (unsavedVideos) {
      setConfirmingDiscard(true);
      return;
    }
    await saveStage();
  }

  async function saveStage() {
    const payload = formToStagePayload(values);
    let savedStage: Stage;
    try {
      savedStage = stage
        ? await updateStage.mutateAsync({ stageId: stage.id, input: payload })
        : await createStage.mutateAsync(payload);
    } catch (error) {
      setSubmitError(describeSetupError(error, 'Não foi possível salvar a etapa.'));
      return;
    }

    if (!stage && scored) {
      // Etapa pontuada nova segue direto para critérios, pesos e rubricas.
      notify.success(`Etapa ${payload.name} cadastrada. Agora defina os critérios da avaliação.`);
      navigate(`${LIST_PATH}/${savedStage.id}/avaliacao`);
      return;
    }
    notify.success(
      stage ? `Etapa ${payload.name} atualizada.` : `Etapa ${payload.name} cadastrada.`,
    );
    navigate(LIST_PATH);
  }

  function discard() {
    setValues(saved);
    setTouched(new Set());
    setSubmitted(false);
    setSubmitError(null);
  }

  const savedDays = stage ? stageDays(stage) : null;
  const readOnly = !editable;
  const status = STAGE_STATUS_LABEL[stageStatus(values)];
  const othersTotal = stagesTotal(others);
  const savedTotal = stagesTotal(stages);
  const scoredOthers = others.filter((item) => item.scored);

  const nameField = (
    <TextField
      label={editing ? 'Nome *' : 'Nome da etapa *'}
      placeholder="Informe o nome"
      value={values.name}
      maxLength={100}
      disabled={readOnly}
      error={errorFor('name')}
      onChange={(event) => update('name', event.target.value)}
    />
  );
  const descriptionField = (
    <Textarea
      label="O que entregar"
      hint="Aparece para o aluno na etapa. Opcional."
      placeholder="Ex.: vídeo de 2 a 5 minutos mostrando o protótipo"
      value={values.description}
      maxLength={STAGE_DESCRIPTION_LIMIT}
      disabled={readOnly}
      onChange={(event) => update('description', event.target.value)}
    />
  );
  const orderField = (
    <TextField
      label="Ordem *"
      placeholder="Informe a posição na sequência"
      inputMode="numeric"
      value={values.order}
      disabled={readOnly}
      error={errorFor('order')}
      onChange={(event) => update('order', event.target.value)}
    />
  );
  const kindField = (
    <Select
      label="Tipo *"
      options={STAGE_KIND_OPTIONS}
      value={values.kind}
      disabled={readOnly}
      onChange={(event) => update('kind', event.target.value as StageKind)}
    />
  );
  const statusField = (
    <TextField
      label="Status"
      value={status}
      readOnly
      disabled
      hint="Definido pelas datas da etapa."
    />
  );
  const scoreField = scored && (
    <TextField
      label="Pontuação máxima *"
      placeholder="0,0"
      inputMode="decimal"
      value={values.maxScore}
      disabled={readOnly}
      error={errorFor('maxScore')}
      hint="A soma das etapas deve continuar exatamente 10,0."
      onChange={(event) => update('maxScore', event.target.value)}
    />
  );
  const patchField = (index: number, change: Partial<FieldDraft>) =>
    update(
      'fields',
      values.fields.map((field, position) =>
        position === index ? { ...field, ...change } : field,
      ),
    );
  const fieldsCard = values.kind === 'SUBMISSION' && (
    <SetupCard title="Campos de entrega" subtitle="O que a equipe envia nesta etapa.">
      <div className={styles.fields}>
        {values.fields.length === 0 && (
          <Notice tone="warning" title="Nenhum campo de entrega">
            Sem campos, a equipe não terá o que enviar nesta etapa.
          </Notice>
        )}
        {values.fields.map((field, index) => (
          <fieldset key={field.id ?? `novo-${index}`} className={styles.fields} disabled={readOnly}>
            <legend className="sr-only">Campo de entrega {index + 1}</legend>
            <div className={styles.row}>
              <Select
                label={`Tipo do campo ${index + 1}`}
                options={FIELD_KIND_OPTIONS}
                value={field.kind}
                onChange={(event) =>
                  patchField(index, { kind: event.target.value as DeliverableFieldKind })
                }
              />
              <TextField
                label={`Nome do campo ${index + 1} *`}
                maxLength={150}
                value={field.label}
                onChange={(event) => patchField(index, { label: event.target.value })}
              />
            </div>
            {field.kind === 'FILE' && (
              <div className={styles.row}>
                <TextField
                  label={`Formatos do campo ${index + 1}`}
                  placeholder="pdf, zip"
                  maxLength={200}
                  value={field.formats}
                  onChange={(event) => patchField(index, { formats: event.target.value })}
                />
                <TextField
                  label={`Tamanho máximo (MB) do campo ${index + 1}`}
                  inputMode="numeric"
                  value={field.maxSizeMb}
                  onChange={(event) => patchField(index, { maxSizeMb: event.target.value })}
                />
              </div>
            )}
            <Checkbox
              label="Entrega obrigatória"
              checked={field.required}
              onChange={(event) => patchField(index, { required: event.target.checked })}
            />
            <div>
              <button
                type="button"
                className={styles.link}
                onClick={() =>
                  update(
                    'fields',
                    values.fields.filter((_, position) => position !== index),
                  )
                }
              >
                Remover campo {index + 1}
              </button>
            </div>
          </fieldset>
        ))}
        {errorFor('fields') && (
          <p role="alert" className={styles.actionsError}>
            {errorFor('fields')}
          </p>
        )}
        {!readOnly && (
          <div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => update('fields', [...values.fields, emptyFieldDraft()])}
            >
              Adicionar campo de entrega
            </Button>
          </div>
        )}
      </div>
    </SetupCard>
  );
  const dateFields = (
    <div className={styles.row}>
      <TextField
        label="Início *"
        type="date"
        value={values.startDay}
        disabled={readOnly}
        error={errorFor('startDay')}
        onChange={(event) => update('startDay', event.target.value)}
      />
      <TextField
        label="Fim *"
        type="date"
        value={values.endDay}
        disabled={readOnly}
        error={errorFor('endDay')}
        onChange={(event) => update('endDay', event.target.value)}
      />
      {scored && (
        <TextField
          label="Avaliação técnica *"
          type="date"
          value={values.evaluationDay}
          disabled={readOnly}
          error={errorFor('evaluationDay')}
          hint="Prazo para os professores avaliarem a etapa."
          onChange={(event) => update('evaluationDay', event.target.value)}
        />
      )}
    </div>
  );

  const showChronology = validation.chronology !== null && (submitted || datesTouched);
  const chronologyNotice = showChronology && (
    <Notice tone="danger" title="Cronologia inválida">
      {validation.chronology}
      {savedDays && ` O prazo salvo permanece ${formatDay(savedDays.endDay)}.`}
    </Notice>
  );

  const actionsHint = readOnly
    ? null
    : showChronology
      ? 'A ação será liberada após corrigir a inconsistência cronológica.'
      : !valid
        ? 'Preencha os campos obrigatórios e ajuste a distribuição para manter o total de 10,0.'
        : null;
  const actions = !readOnly && (
    <div className={styles.actions}>
      <div className={styles.buttons}>
        {editing ? (
          <Button
            type="button"
            variant="secondary"
            size="large"
            onClick={discard}
            disabled={!dirty}
          >
            Descartar alteração
          </Button>
        ) : (
          <ButtonLink to={LIST_PATH} variant="secondary" size="large">
            Cancelar
          </ButtonLink>
        )}
        <Button
          type="submit"
          size="large"
          loading={saving}
          disabled={!valid || (editing && !dirty)}
        >
          {saving ? 'Salvando…' : 'Salvar etapa'}
        </Button>
      </div>
      {submitError && (
        <p role="alert" className={styles.actionsError}>
          {submitError}
        </p>
      )}
      {actionsHint && <p className={styles.actionsHint}>{actionsHint}</p>}
    </div>
  );

  return (
    <form className={styles.stack} onSubmit={handleSubmit} noValidate>
      <SetupContext crumbs={crumbs} description={description} />

      {readOnly && edition && (
        <Notice tone="info" title="Configuração somente para consulta">
          {lockedReason(edition)}
        </Notice>
      )}

      {editing ? (
        <>
          <SetupCard title="Dados da etapa">
            <div className={styles.fields}>
              <div className={styles.row}>
                {nameField}
                {orderField}
                {kindField}
                {statusField}
              </div>
              {descriptionField}
              {scored && <div className={styles.row}>{scoreField}</div>}
            </div>
            {scored && (
              <Notice
                tone={totalSituation(savedTotal).exact ? 'success' : 'warning'}
                title={`Distribuição salva: ${pointsLabel(savedTotal)}`}
              >
                {stages
                  .filter((item) => item.scored)
                  .map((item) => `${item.name} ${formatPoints(stagePoints(item))}`)
                  .join(' + ')}
                .
              </Notice>
            )}
          </SetupCard>

          {fieldsCard}

          <SetupCard
            title={`Prazos da etapa${datesDirty ? ' • alteração não salva' : ''}`}
            subtitle={
              values.evaluationDay && scored
                ? `A próxima referência é a avaliação técnica em ${formatDay(values.evaluationDay)}.`
                : `Etapa do tipo ${STAGE_KIND_LABEL[values.kind]}.`
            }
          >
            <div className={styles.fields}>{dateFields}</div>
            {chronologyNotice}
            {actions}
            {extendable && (
              <div className={styles.buttons}>
                <Button type="button" variant="secondary" onClick={() => setExtending(true)}>
                  Adiar prazo da etapa
                </Button>
              </div>
            )}
            {stage && <StageExtensionHistory stageId={stage.id} />}
          </SetupCard>
          {extending && extendable && (
            <ExtensionDialog
              title="Adiar prazo da etapa"
              description={`Vale para todas as equipes em ${extendable.name}. Só é possível adiar.`}
              endLabel="Novo fim das entregas *"
              confirmLabel="Adiar prazo"
              successMessage="Prazo da etapa adiado."
              currentEndDay={toDateInput(extendable.ends_at)}
              currentEvaluationDay={
                extendable.scored ? toDateInput(extendable.evaluation_ends_at) : undefined
              }
              submit={({ endDay, evaluationDay, reason }) =>
                extendStageDeadline(extendable.id, {
                  ends_at: endOfDayIso(endDay),
                  ...(evaluationDay ? { evaluation_ends_at: endOfDayIso(evaluationDay) } : {}),
                  reason,
                })
              }
              onClose={() => setExtending(false)}
            />
          )}
        </>
      ) : (
        <>
          <SetupCard title="Dados da etapa">
            <div className={styles.fields}>
              <div className={styles.row}>
                {nameField}
                {orderField}
              </div>
              <div className={styles.row}>
                {kindField}
                {statusField}
              </div>
              {descriptionField}
            </div>
          </SetupCard>

          <SetupCard title="Período e pontuação">
            <div className={styles.fields}>
              {dateFields}
              {scored && <div className={styles.row}>{scoreField}</div>}
            </div>
          </SetupCard>

          {fieldsCard}

          {chronologyNotice}

          {scored &&
            scoredOthers.length > 0 &&
            (toCents(othersTotal) >= TOTAL_CENTS || !totalSituation(validation.total).exact) && (
              <Notice
                tone="warning"
                title={`As outras ${
                  scoredOthers.length === 1
                    ? 'etapa pontuada soma'
                    : `${scoredOthers.length} etapas pontuadas somam`
                } ${pointsLabel(othersTotal)}`}
              >
                {toCents(othersTotal) >= TOTAL_CENTS
                  ? 'Para incluir uma etapa com pontuação, reduza os pontos das outras na lista de Etapas. Salvar fica bloqueado se o novo total passar de 10,0.'
                  : `Com esta etapa, o total fica em ${formatPoints(
                      validation.total,
                    )} de 10,0. A publicação da edição exige a soma exata.`}
              </Notice>
            )}

          {actions}
        </>
      )}
      <ConfirmDialog
        open={confirmingDiscard}
        onOpenChange={setConfirmingDiscard}
        title="Vídeos não salvos"
        description="Salvar a etapa volta para a lista. Para não perder os vídeos, salve-os antes."
        cancelLabel="Voltar aos vídeos"
        confirmLabel="Salvar etapa e descartar"
        onConfirm={() => {
          setConfirmingDiscard(false);
          void saveStage();
        }}
      />
    </form>
  );
}
