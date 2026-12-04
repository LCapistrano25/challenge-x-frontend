import { useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  EmptyState,
  Input,
  Select,
  TextField,
  Textarea,
  notify,
} from '@/shared/ui';
import { Notice, SetupCard, SetupContext, SetupFooter } from '../components/setup/SetupParts';
import styles from '../components/setup/Setup.module.css';
import { setupStateView } from '../components/setup/SetupState';
import { useAdminEdition } from '../hooks/useAdminEdition';
import { useSetupHeader } from '../hooks/useSetupHeader';
import {
  useEvaluationSetup,
  useSetStageCriteria,
  useStageEdition,
  useUpdateCriterion,
} from '../hooks/useEvaluationSetup';
import {
  DEFAULT_CRITERION_WEIGHT,
  stageGrade,
  validateWeight,
  weightShares,
} from '../lib/criteria';
import { isEditionEditable, lockedReason } from '../lib/editions';
import { describeSetupError } from '../lib/errors';
import {
  RUBRIC_LEVELS,
  draftToRubric,
  filledLevels,
  isRubricComplete,
  parseRubric,
  rubricToDraft,
  serializeRubric,
  validateRubricDraft,
  type RubricDraft,
  type RubricLevelErrors,
  type RubricLevelKey,
} from '../lib/rubric';
import { decimalToNumber, formatPoints, parsePoints, toDecimal } from '../lib/score';
import { stagePoints } from '../lib/stages';
import type { AdminEdition, Criterion, Stage } from '../types';

const LIST_PATH = '/admin/etapas';
const DESCRIPTOR_LIMIT = 500;

type Setup = ReturnType<typeof useEvaluationSetup>;

/**
 * Avaliação da etapa: critérios e pesos, a conta da nota e as rubricas, num lugar só.
 * O peso (`StageCriterion.max_score`) define quanto o critério conta na etapa (D-02); a
 * pontuação dos níveis da rubrica é referência para o professor, não entra na conta.
 */
export function StageEvaluationPage() {
  const { stageId } = useParams();
  useSetupHeader('Avaliação da etapa', 'ETAPAS');
  const editionState = useAdminEdition();
  const { edition } = editionState;
  const setup = useEvaluationSetup(edition?.id);
  const stage = setup.stages.find((item) => String(item.id) === stageId);
  const finding = useStageEdition(Number(stageId) || undefined);
  const blocked = setupStateView(editionState, {
    ...setup,
    isLoading: setup.isLoading || (!stage && finding),
  });
  const crumbs = [
    { label: 'Início', to: '/admin' },
    { label: 'Etapas', to: LIST_PATH },
    { label: stage ? `Avaliação: ${stage.name}` : 'Avaliação da etapa' },
  ];

  if (blocked || !edition || !stage || !stage.scored) {
    return (
      <div className={styles.page}>
        <SetupContext crumbs={crumbs} description="Critérios, pesos e rubricas da etapa." />
        {blocked ?? (
          <Alert
            tone={stage ? 'info' : 'danger'}
            title={stage ? 'Esta etapa não vale pontos' : 'Etapa não encontrada'}
            action={
              <ButtonLink to={LIST_PATH} size="small" variant="secondary">
                Voltar às etapas
              </ButtonLink>
            }
          >
            {stage
              ? 'Só as etapas de entrega têm critérios e rubricas.'
              : 'Ela pode ter sido removida ou pertencer a outra edição.'}
          </Alert>
        )}
        <SetupFooter edition={edition} />
      </div>
    );
  }

  return (
    <StageEvaluation key={stage.id} edition={edition} setup={setup} stage={stage} crumbs={crumbs} />
  );
}

interface Row {
  criterionId: number;
  name: string;
  weight: string;
}

function StageEvaluation({
  edition,
  setup,
  stage,
  crumbs,
}: {
  edition: AdminEdition;
  setup: Setup;
  stage: Stage;
  crumbs: { label: string; to?: string }[];
}) {
  const editable = isEditionEditable(edition);
  const points = stagePoints(stage);
  const linked = setup.stageCriteria.get(stage.id) ?? [];
  const savedRows: Row[] = linked.map((item) => ({
    criterionId: item.criterion.id,
    name: item.criterion.name,
    weight: formatPoints(decimalToNumber(item.max_score) ?? DEFAULT_CRITERION_WEIGHT),
  }));
  const rubricFor = (id: number) =>
    parseRubric(setup.criteria.find((criterion) => criterion.id === id)?.rubric);
  const complete = linked.filter((item) =>
    isRubricComplete(rubricFor(item.criterion.id), decimalToNumber(item.max_score)),
  ).length;

  return (
    <div className={styles.page}>
      <SetupContext
        crumbs={crumbs}
        description={`${stage.name} vale ${formatPoints(points)} dos 10,0 pontos. ${
          editable
            ? 'Escolha os critérios, ajuste os pesos e descreva os níveis da rubrica.'
            : 'Confira os critérios, os pesos e os níveis da rubrica.'
        }`}
        action={
          <div style={{ display: 'flex', gap: 'var(--spacing-3)', flexWrap: 'wrap' }}>
            <Badge tone="brand" shape="pill">
              {`Vale ${formatPoints(points)} pontos`}
            </Badge>
            {linked.length > 0 && (
              <Badge tone={complete === linked.length ? 'success' : 'warning'} shape="pill">
                {`Rubricas: ${complete} de ${linked.length} completas`}
              </Badge>
            )}
          </div>
        }
      />

      {!editable && (
        <Notice tone="info" title="Configuração somente para consulta">
          {lockedReason(edition)}
        </Notice>
      )}

      <CriteriaCard
        stage={stage}
        criteria={setup.criteria}
        savedRows={savedRows}
        editable={editable}
        rubricFor={rubricFor}
      />

      {savedRows.length > 0 && <GradeExample rows={savedRows} points={points} />}

      {savedRows.length > 0 && (
        <RubricsCard
          rows={linked
            .map((item) => ({
              criterion: setup.criteria.find((c) => c.id === item.criterion.id)!,
              max: decimalToNumber(item.max_score),
            }))
            .filter((row) => row.criterion)}
          editable={editable}
        />
      )}

      <SetupFooter edition={edition} />
    </div>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* 1. Critérios e pesos                                                                        */
/* ------------------------------------------------------------------------------------------ */

function CriteriaCard({
  stage,
  criteria,
  savedRows,
  editable,
  rubricFor,
}: {
  stage: Stage;
  criteria: readonly Criterion[];
  savedRows: Row[];
  editable: boolean;
  rubricFor: (id: number) => ReturnType<typeof parseRubric>;
}) {
  const setStageCriteria = useSetStageCriteria();
  // Rascunho da lista; `null` = mostra o que está salvo.
  const [draft, setDraft] = useState<Row[] | null>(null);
  const [adding, setAdding] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const rows = draft ?? savedRows;
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(savedRows);
  const shares = weightShares(
    rows.map((row) => row.weight),
    stagePoints(stage),
  );
  const errors = rows.map((row) => validateWeight(row.weight));
  const available = criteria.filter((c) => !rows.some((row) => row.criterionId === c.id));

  function change(next: Row[]) {
    setDraft(next);
    setSubmitError(null);
  }

  function add() {
    const criterion = available.find((c) => String(c.id) === adding) ?? available[0];
    if (!criterion) return;
    change([
      ...rows,
      {
        criterionId: criterion.id,
        name: criterion.name,
        weight: formatPoints(DEFAULT_CRITERION_WEIGHT),
      },
    ]);
    setAdding('');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty || setStageCriteria.isPending) return;
    if (rows.length === 0) {
      setSubmitError('Inclua ao menos um critério na etapa.');
      return;
    }
    if (errors.some(Boolean)) return;
    try {
      await setStageCriteria.mutateAsync([
        {
          stageId: stage.id,
          items: rows.map((row) => ({
            criterion_id: row.criterionId,
            max_score: toDecimal(parsePoints(row.weight)!),
          })),
        },
      ]);
      notify.success(`Critérios da etapa ${stage.name} salvos.`);
      setDraft(null);
    } catch (error) {
      setSubmitError(describeSetupError(error, 'Não foi possível salvar os critérios da etapa.'));
    }
  }

  return (
    <SetupCard
      as="form"
      title={`1. Critérios e pesos${dirty ? ' • alterações não salvas' : ''}`}
      subtitle="O peso diz quanto o critério conta dentro da etapa. Pesos iguais dividem os pontos por igual."
      onSubmit={handleSubmit}
      noValidate
    >
      {rows.length === 0 ? (
        <EmptyState
          title="Nenhum critério na etapa"
          description={
            criteria.length === 0
              ? 'Cadastre os critérios da edição no catálogo e volte para incluí-los aqui.'
              : 'Inclua os critérios que a banca vai usar nesta etapa.'
          }
          action={
            criteria.length === 0 ? (
              <ButtonLink to="/admin/criterios-rubricas" variant="secondary" size="small">
                Ir para o catálogo de critérios
              </ButtonLink>
            ) : undefined
          }
        />
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Critério</th>
                <th scope="col">Peso</th>
                <th scope="col">Parte da nota da etapa</th>
                <th scope="col">Rubrica</th>
                {editable && <th scope="col">Ações</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => {
                const filled = filledLevels(rubricFor(row.criterionId));
                return (
                  <tr key={row.criterionId}>
                    <td>{row.name}</td>
                    <td>
                      <Input
                        aria-label={`Peso de ${row.name}`}
                        style={{ width: '6rem' }}
                        inputMode="decimal"
                        value={row.weight}
                        disabled={!editable}
                        invalid={dirty && Boolean(errors[index])}
                        onChange={(event) =>
                          change(
                            rows.map((item, position) =>
                              position === index ? { ...item, weight: event.target.value } : item,
                            ),
                          )
                        }
                      />
                      {dirty && errors[index] && (
                        <p role="alert" className={styles.actionsError}>
                          {errors[index]}
                        </p>
                      )}
                    </td>
                    <td>
                      {errors[index]
                        ? '—'
                        : `até ${formatPoints(shares[index]!)} pts (${Math.round(
                            (shares[index]! / (stagePoints(stage) || 1)) * 100,
                          )}%)`}
                    </td>
                    <td>
                      <Badge tone={filled === 4 ? 'success' : 'warning'} shape="pill">
                        {filled === 4 ? 'Completa' : `${filled} de 4 níveis`}
                      </Badge>
                    </td>
                    {editable && (
                      <td>
                        <button
                          type="button"
                          className={styles.link}
                          aria-label={`Remover ${row.name} da etapa`}
                          onClick={() => change(rows.filter((_, position) => position !== index))}
                        >
                          Remover
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editable && available.length > 0 && (
        <div className={styles.filters} style={{ alignItems: 'end' }}>
          <Select
            label="Incluir critério do catálogo"
            options={available.map((c) => ({ value: String(c.id), label: c.name }))}
            value={adding || String(available[0]!.id)}
            onChange={(event) => setAdding(event.target.value)}
          />
          <Button type="button" variant="secondary" size="large" onClick={add}>
            Incluir
          </Button>
        </div>
      )}

      {editable && (
        <div className={styles.actions}>
          <div className={styles.buttons}>
            <Button
              type="button"
              variant="secondary"
              size="large"
              disabled={!dirty}
              onClick={() => {
                setDraft(null);
                setSubmitError(null);
              }}
            >
              Descartar alterações
            </Button>
            <Button
              type="submit"
              size="large"
              disabled={!dirty}
              loading={setStageCriteria.isPending}
            >
              {setStageCriteria.isPending ? 'Salvando…' : 'Salvar critérios'}
            </Button>
          </div>
          {submitError && (
            <p role="alert" className={styles.actionsError}>
              {submitError}
            </p>
          )}
        </div>
      )}
    </SetupCard>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Como a nota é calculada                                                                     */
/* ------------------------------------------------------------------------------------------ */

function GradeExample({ rows, points }: { rows: Row[]; points: number }) {
  const weights = rows.map((row) => parsePoints(row.weight) ?? 0);
  // Exemplo inicial: 80% do peso em cada critério.
  const [grades, setGrades] = useState<string[]>(() =>
    weights.map((weight) => formatPoints(weight * 0.8)),
  );
  const values = weights.map((weight, index) =>
    Math.min(Math.max(parsePoints(grades[index] ?? '') ?? 0, 0), weight),
  );
  const result = stageGrade(values, weights, points);

  return (
    <SetupCard
      title="Como a nota é calculada"
      subtitle="O professor dá uma nota de 0 até o peso em cada critério. A nota da etapa é a soma das notas dividida pela soma dos pesos, vezes o valor da etapa. Com mais de um professor, vale a média das avaliações finalizadas."
    >
      <div className={styles.row}>
        {rows.map((row, index) => (
          <TextField
            key={row.criterionId}
            label={`Exemplo: nota em ${row.name}`}
            hint={`De 0 a ${formatPoints(weights[index]!)}.`}
            inputMode="decimal"
            value={grades[index] ?? ''}
            onChange={(event) =>
              setGrades(
                grades.map((grade, position) => (position === index ? event.target.value : grade)),
              )
            }
          />
        ))}
      </div>
      <Notice
        tone="info"
        title={`Nota da etapa: ${formatPoints(result)} de ${formatPoints(points)} pontos`}
      >
        {`(${values.map(formatPoints).join(' + ')}) ÷ (${weights.map(formatPoints).join(' + ')}) × ${formatPoints(points)} = ${formatPoints(result)}`}
      </Notice>
    </SetupCard>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* 2. Rubricas                                                                                 */
/* ------------------------------------------------------------------------------------------ */

function RubricsCard({
  rows,
  editable,
}: {
  rows: { criterion: Criterion; max: number | null }[];
  editable: boolean;
}) {
  const firstIncomplete = rows.find(
    (row) => !isRubricComplete(parseRubric(row.criterion.rubric), row.max),
  );
  // `undefined` = abre o primeiro incompleto; `null` = todos fechados.
  const [openId, setOpenId] = useState<number | null | undefined>(undefined);
  const open =
    openId === undefined ? (editable ? firstIncomplete?.criterion.id : undefined) : openId;

  function nextAfter(id: number) {
    const index = rows.findIndex((row) => row.criterion.id === id);
    return rows
      .slice(index + 1)
      .concat(rows.slice(0, index))
      .find((row) => !isRubricComplete(parseRubric(row.criterion.rubric), row.max));
  }

  return (
    <SetupCard
      title="2. Rubricas"
      subtitle="Descreva os 4 níveis de cada critério e salve tudo de uma vez. A pontuação do nível é uma referência para o professor, que pode dar qualquer nota de 0 até o peso."
    >
      <div className={styles.fields}>
        {rows.map((row) => {
          const rubric = parseRubric(row.criterion.rubric);
          const filled = filledLevels(rubric);
          const isOpen = open === row.criterion.id;
          return isOpen ? (
            <RubricEditor
              key={row.criterion.id}
              criterion={row.criterion}
              max={row.max}
              editable={editable}
              onClose={() => setOpenId(null)}
              onSaved={() => setOpenId(nextAfter(row.criterion.id)?.criterion.id ?? null)}
            />
          ) : (
            <div
              key={row.criterion.id}
              className={styles.card}
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 'var(--spacing-4)',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: 'var(--spacing-5)',
              }}
            >
              <div style={{ display: 'grid', gap: 'var(--spacing-1)', minWidth: 0 }}>
                <strong>{row.criterion.name}</strong>
                <span className={styles.muted}>
                  {RUBRIC_LEVELS.filter(({ key }) => rubric.levels[key])
                    .map(({ key, label }) => `${label} ${formatPoints(rubric.levels[key]!.points)}`)
                    .join(' · ') || 'Nenhum nível descrito'}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 'var(--spacing-4)', alignItems: 'center' }}>
                <Badge tone={filled === 4 ? 'success' : 'warning'} shape="pill">
                  {filled === 4 ? 'Completa' : `${filled} de 4 níveis`}
                </Badge>
                <button
                  type="button"
                  className={styles.link}
                  aria-label={`${editable ? (filled ? 'Editar' : 'Preencher') : 'Ver'} rubrica de ${row.criterion.name}`}
                  onClick={() => setOpenId(row.criterion.id)}
                >
                  {editable ? (filled ? 'Editar' : 'Preencher') : 'Ver'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </SetupCard>
  );
}

function RubricEditor({
  criterion,
  max,
  editable,
  onClose,
  onSaved,
}: {
  criterion: Criterion;
  max: number | null;
  editable: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const updateCriterion = useUpdateCriterion();
  const saved = parseRubric(criterion.rubric);
  const [draft, setDraft] = useState<RubricDraft>(() => rubricToDraft(saved));
  const [errors, setErrors] = useState<Partial<Record<RubricLevelKey, RubricLevelErrors>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const filled = filledLevels(draftToRubric('', draft));

  function edit(key: RubricLevelKey, field: 'points' | 'descriptor', value: string) {
    setDraft({ ...draft, [key]: { ...draft[key], [field]: value } });
    setErrors({ ...errors, [key]: { ...errors[key], [field]: undefined } });
    setSubmitError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (updateCriterion.isPending) return;
    const found = validateRubricDraft(draft, max);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      // O erro pode estar fora da tela, acima do botão: leva o foco até ele (no meio da tela,
      // longe do cabeçalho fixo).
      const form = event.currentTarget;
      setTimeout(() => {
        const invalid = form.querySelector<HTMLElement>('[aria-invalid="true"]');
        invalid?.focus({ preventScroll: true });
        invalid?.scrollIntoView?.({ block: 'center' });
      });
      return;
    }
    try {
      await updateCriterion.mutateAsync({
        criterionId: criterion.id,
        input: { rubric: serializeRubric(draftToRubric(saved.description, draft)) },
      });
      notify.success(`Rubrica de ${criterion.name} salva.`);
      onSaved();
    } catch (error) {
      setSubmitError(describeSetupError(error, 'Não foi possível salvar a rubrica.'));
    }
  }

  return (
    <form
      className={styles.card}
      style={{ borderColor: 'var(--color-primary)', display: 'grid', gap: 'var(--spacing-5)' }}
      aria-label={`Rubrica de ${criterion.name}`}
      onSubmit={handleSubmit}
      noValidate
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 'var(--spacing-4)',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <strong>{criterion.name}</strong>
        <Badge tone={filled === 4 ? 'success' : 'warning'} shape="pill">
          {`${filled} de 4 níveis preenchidos`}
        </Badge>
      </div>
      <div className={`${styles.fields} ${styles.row}`}>
        {RUBRIC_LEVELS.map(({ key, label }) => (
          <fieldset
            key={key}
            style={{
              border: 0,
              margin: 0,
              padding: 0,
              display: 'grid',
              gap: 'var(--spacing-3)',
              minWidth: 0,
            }}
          >
            <legend style={{ fontWeight: 600, marginBottom: 'var(--spacing-3)' }}>{label}</legend>
            <TextField
              label={`Pontuação de referência (${label})`}
              inputMode="decimal"
              placeholder="0,0"
              value={draft[key].points}
              disabled={!editable}
              error={errors[key]?.points}
              onChange={(event) => edit(key, 'points', event.target.value)}
            />
            <Textarea
              label={`Descritor (${label})`}
              placeholder="O que a equipe mostra neste nível"
              rows={3}
              maxLength={DESCRIPTOR_LIMIT}
              value={draft[key].descriptor}
              disabled={!editable}
              error={errors[key]?.descriptor}
              onChange={(event) => edit(key, 'descriptor', event.target.value)}
            />
          </fieldset>
        ))}
      </div>
      <div className={styles.actions}>
        <p className={styles.actionsHint}>
          {max !== null
            ? `Pontuação de 0,0 até o peso (${formatPoints(max)}), crescendo de Insuficiente para Excelente.`
            : 'Pontuação crescendo de Insuficiente para Excelente.'}
        </p>
        <div className={styles.buttons}>
          <Button type="button" variant="secondary" size="large" onClick={onClose}>
            Fechar
          </Button>
          {editable && (
            <Button type="submit" size="large" loading={updateCriterion.isPending}>
              {updateCriterion.isPending ? 'Salvando…' : 'Salvar rubrica do critério'}
            </Button>
          )}
        </div>
        {submitError && (
          <p role="alert" className={styles.actionsError}>
            {submitError}
          </p>
        )}
      </div>
    </form>
  );
}
