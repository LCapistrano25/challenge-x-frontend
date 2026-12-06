import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button, ConfirmDialog, EmptyState, Pagination, TextField, notify } from '@/shared/ui';
import { TiebreakSection } from '../components/TiebreakSection';
import { Notice, SetupCard, SetupContext, SetupFooter } from '../components/setup/SetupParts';
import styles from '../components/setup/Setup.module.css';
import { setupStateView } from '../components/setup/SetupState';
import { useAdminEdition } from '../hooks/useAdminEdition';
import { useSetupHeader } from '../hooks/useSetupHeader';
import {
  useCreateCriterion,
  useDeleteCriterion,
  useEvaluationSetup,
  useUpdateCriterion,
} from '../hooks/useEvaluationSetup';
import {
  buildCatalogRows,
  emptyCriterionForm,
  rowToCriterionForm,
  searchCatalog,
  validateCriterionForm,
  type CatalogRow,
  type CriterionFormErrors,
  type CriterionFormValues,
} from '../lib/criteria';
import { isEditionEditable, lockedReason } from '../lib/editions';
import { describeSetupError, setupErrorCode } from '../lib/errors';
import { parseRubric, serializeRubric } from '../lib/rubric';

const PAGE_SIZE = 10;
type Mode = { kind: 'create' } | { kind: 'edit'; row: CatalogRow } | null;

/**
 * Catálogo de critérios da edição: nome e descrição. Em que etapa o critério entra, com que
 * peso e com qual rubrica fica na avaliação de cada etapa (/admin/etapas/:id/avaliacao).
 */
export function CriteriaRubricsPage() {
  useSetupHeader('Catálogo de critérios', 'AVALIAÇÕES');
  const editionState = useAdminEdition();
  const { edition } = editionState;
  const setup = useEvaluationSetup(edition?.id);
  const createCriterion = useCreateCriterion(edition?.id);
  const updateCriterion = useUpdateCriterion();
  const deleteCriterion = useDeleteCriterion();
  const [removing, setRemoving] = useState<CatalogRow | null>(null);

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [mode, setMode] = useState<Mode>(null);
  const [values, setValues] = useState<CriterionFormValues>(emptyCriterionForm);
  const [errors, setErrors] = useState<CriterionFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const blocked = setupStateView(editionState, setup);
  const editable = isEditionEditable(edition);
  const { stages, criteria, stageCriteria } = setup;

  const rows = buildCatalogRows(criteria, stages, stageCriteria);
  const filtered = searchCatalog(rows, search);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const visible = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const saving = createCriterion.isPending || updateCriterion.isPending;

  function open(next: Mode) {
    setMode(next);
    setValues(next?.kind === 'edit' ? rowToCriterionForm(next.row) : emptyCriterionForm());
    setErrors({});
    setSubmitError(null);
    requestAnimationFrame(() => {
      formRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      formRef.current?.querySelector('input')?.focus();
    });
  }

  function update(field: keyof CriterionFormValues, value: string) {
    setValues((currentValues) => ({ ...currentValues, [field]: value }));
    setErrors((currentErrors) => ({ ...currentErrors, [field]: undefined }));
    setSubmitError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mode || saving) return;
    const editingRow = mode.kind === 'edit' ? mode.row : null;
    const found = validateCriterionForm(values, {
      criteria,
      criterionId: editingRow?.criterion.id ?? null,
    });
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const name = values.name.trim();
    const rubric = serializeRubric({
      ...(editingRow?.rubric ?? parseRubric(null)),
      description: values.description,
    });
    try {
      if (!editingRow) {
        await createCriterion.mutateAsync({ name, rubric });
      } else if (name !== editingRow.criterion.name || rubric !== editingRow.criterion.rubric) {
        await updateCriterion.mutateAsync({
          criterionId: editingRow.criterion.id,
          input: { name, rubric },
        });
      }
    } catch (error) {
      if (setupErrorCode(error) === 'criterion_name_taken') {
        setErrors({ name: 'Já existe critério com este nome na edição.' });
      } else {
        setSubmitError(describeSetupError(error, 'Não foi possível salvar o critério.'));
      }
      return;
    }
    notify.success(editingRow ? `Critério ${name} atualizado.` : `Critério ${name} cadastrado.`);
    setMode(null);
  }

  return (
    <div className={styles.page}>
      <SetupContext
        crumbs={[
          { label: 'Início', to: '/admin' },
          { label: 'Avaliações' },
          { label: 'Catálogo de critérios' },
        ]}
        description="O que pode ser avaliado nesta edição. Etapa, peso e rubrica ficam na avaliação de cada etapa."
        action={
          editable && !blocked ? (
            <Button size="large" onClick={() => open({ kind: 'create' })}>
              Novo critério
            </Button>
          ) : undefined
        }
      />

      {blocked ?? (
        <>
          {!editable && edition && (
            <Notice tone="info" title="Configuração somente para consulta">
              {lockedReason(edition)}
            </Notice>
          )}

          <SetupCard title="Critérios da edição">
            <div className={styles.filters}>
              <TextField
                label="Buscar"
                type="search"
                placeholder="Buscar critério"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </div>

            {filtered.length === 0 ? (
              <EmptyState
                title={
                  rows.length === 0 ? 'Nenhum critério cadastrado' : 'Nenhum critério encontrado'
                }
                description={
                  rows.length === 0
                    ? 'Cadastre os critérios que a banca usará para avaliar as etapas.'
                    : 'Ajuste a busca.'
                }
              />
            ) : (
              <div>
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th scope="col">Critério</th>
                        <th scope="col">Descrição</th>
                        <th scope="col">Usado em</th>
                        <th scope="col">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visible.map((row) => (
                        <tr
                          key={row.criterion.id}
                          className={
                            mode?.kind === 'edit' && mode.row.criterion.id === row.criterion.id
                              ? styles.selectedRow
                              : undefined
                          }
                        >
                          <td>{row.criterion.name}</td>
                          <td>
                            {row.rubric.description || <span className={styles.muted}>—</span>}
                          </td>
                          <td>
                            {row.stages.length > 0 ? (
                              row.stages.map((stage, index) => (
                                <span key={stage.id}>
                                  {index > 0 && ', '}
                                  <Link
                                    className={styles.link}
                                    to={`/admin/etapas/${stage.id}/avaliacao`}
                                  >
                                    {stage.name}
                                  </Link>
                                </span>
                              ))
                            ) : (
                              <span className={styles.muted}>Nenhuma etapa</span>
                            )}
                          </td>
                          <td>
                            <button
                              type="button"
                              className={styles.link}
                              disabled={!editable}
                              aria-label={`Editar ${row.criterion.name}`}
                              onClick={() => open({ kind: 'edit', row })}
                            >
                              Editar
                            </button>
                            {row.stages.length === 0 && (
                              <>
                                {' '}
                                <button
                                  type="button"
                                  className={styles.link}
                                  disabled={!editable}
                                  aria-label={`Excluir ${row.criterion.name}`}
                                  onClick={() => setRemoving(row)}
                                >
                                  Excluir
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className={styles.tableFooter}>
                  <span>
                    {(current - 1) * PAGE_SIZE + 1}–{(current - 1) * PAGE_SIZE + visible.length} de{' '}
                    {filtered.length} {filtered.length === 1 ? 'critério' : 'critérios'}
                  </span>
                  <Pagination page={current} pageCount={pageCount} onPageChange={setPage} />
                </div>
              </div>
            )}
          </SetupCard>

          {edition && (
            <TiebreakSection
              key={edition.id}
              editionId={edition.id}
              closed={edition.status === 'CLOSED'}
            />
          )}

          <ConfirmDialog
            open={removing !== null}
            onOpenChange={(next) => !next && setRemoving(null)}
            title="Excluir critério?"
            description={`${removing?.criterion.name ?? ''} será excluído da edição.`}
            confirmLabel="Excluir"
            tone="danger"
            loading={deleteCriterion.isPending}
            onConfirm={() => {
              if (!removing) return;
              const { id } = removing.criterion;
              deleteCriterion.mutate(id, {
                onSuccess: () => {
                  notify.success('Critério excluído.');
                  if (mode?.kind === 'edit' && mode.row.criterion.id === id) setMode(null);
                },
                onError: (error) =>
                  notify.error(describeSetupError(error, 'Não foi possível excluir o critério.')),
                onSettled: () => setRemoving(null),
              });
            }}
          />

          {mode && editable && (
            <SetupCard
              as="form"
              ref={formRef}
              title={mode.kind === 'edit' ? 'Editar critério' : 'Novo critério'}
              subtitle={
                mode.kind === 'edit'
                  ? `Critério selecionado: ${mode.row.criterion.name}`
                  : 'Depois de cadastrar, inclua o critério na avaliação de uma etapa.'
              }
              onSubmit={handleSubmit}
              noValidate
            >
              <div className={styles.fields}>
                <TextField
                  label="Nome do critério *"
                  placeholder="Informe o nome"
                  maxLength={150}
                  value={values.name}
                  error={errors.name}
                  onChange={(event) => update('name', event.target.value)}
                />
                <TextField
                  label="Descrição"
                  placeholder="Descreva o que o critério avalia"
                  value={values.description}
                  onChange={(event) => update('description', event.target.value)}
                />
              </div>
              <div className={styles.actions}>
                <div className={styles.buttons}>
                  <Button
                    type="button"
                    variant="secondary"
                    size="large"
                    onClick={() => setMode(null)}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit" size="large" loading={saving}>
                    {saving ? 'Salvando…' : 'Salvar critério'}
                  </Button>
                </div>
                {submitError && (
                  <p role="alert" className={styles.actionsError}>
                    {submitError}
                  </p>
                )}
              </div>
            </SetupCard>
          )}

          <Notice tone="info" title="Só critérios sem etapa podem ser excluídos">
            Para usar um critério, inclua-o em "Configurar avaliação" da etapa, na lista de Etapas.
          </Notice>
        </>
      )}

      <SetupFooter edition={edition} />
    </div>
  );
}
