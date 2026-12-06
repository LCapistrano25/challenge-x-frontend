import { useId, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Button, Checkbox, Input, Select, notify } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';
import { useRegisterProject, useSelectProjectChallenge } from '../hooks/useProjectRegistration';
import {
  PROJECT_ADVISOR_MAX,
  PROJECT_SHORT_MAX,
  PROJECT_SUMMARY_MAX,
  PROJECT_TEXT_MAX,
  PROJECT_TITLE_MAX,
  describeProjectError,
  firstInvalidField,
  projectClosingCode,
  projectDetailErrors,
  projectErrorField,
  toCategoryOptions,
  toProjectWrite,
  toSdgOptions,
  validateProjectForm,
  type ProjectClosingCode,
  type ProjectFormErrors,
  type ProjectFormValues,
} from '../lib/project-registration';
import type { Project, ProjectOptions } from '../types';
import styles from './ProjectRegistration.module.css';

export interface ProjectFormProps {
  teamId: number;
  options: ProjectOptions;
  /** Valores iniciais (dados do projeto já salvos ou formulário vazio). */
  initialValues: ProjectFormValues;
  /** Indica se o projeto já existe no backend (passo 1 concluído). */
  hasProject?: boolean;
  /** A declaração já está registrada: a caixa não aparece nem é pedida de novo. */
  declarationRegistered?: boolean;
  /** Bloqueia o preenchimento (ex.: prazo de cadastro encerrado). */
  disabled?: boolean;
  /** Depois da formação: desafio e eixo travados, só os textos são salvos. */
  textsOnly?: boolean;
  onRegistered: (project: Project) => void;
  /** A API recusou por prazo ou desclassificação: a página atualiza o que ainda pode salvar. */
  onClosed?: (code: ProjectClosingCode) => void;
  /** "edit": o projeto já foi cadastrado e a liderança atualiza os dados. */
  mode?: 'register' | 'edit';
}

interface FieldProps {
  id: string;
  label: string;
  value: string;
  error?: string;
  hint?: string;
  maxLength?: number;
  required?: boolean;
  disabled?: boolean;
  onChange: (value: string) => void;
}

interface TextFieldProps extends FieldProps {
  type?: 'text' | 'email' | 'url';
  placeholder?: string;
}

/** Orientação ou erro abaixo do campo, com o contador à direita quando há limite. */
function FieldFooter({
  id,
  error,
  hint,
  maxLength,
  length,
}: {
  id: string;
  error?: string;
  hint?: string;
  maxLength?: number;
  length: number;
}) {
  const message: ReactNode = error ? (
    <p id={id} role="alert" className={styles.fieldError}>
      {error}
    </p>
  ) : hint ? (
    <p id={id} className={styles.caption}>
      {hint}
    </p>
  ) : null;

  if (!maxLength) return message;
  return (
    <div className={styles.fieldFooter}>
      {message ?? <span />}
      <span className={styles.counter} aria-live="polite">
        {length}/{maxLength}
      </span>
    </div>
  );
}

const describedBy = (id: string, props: Pick<FieldProps, 'error' | 'hint'>) =>
  props.error || props.hint ? id : undefined;

/** Campo de uma linha do Figma ("Entrada" 48px). */
function TextField({
  id,
  label,
  value,
  error,
  hint,
  maxLength,
  type = 'text',
  placeholder,
  required = false,
  disabled,
  onChange,
}: TextFieldProps) {
  const messageId = `${id}-message`;
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <Input
        id={id}
        type={type}
        inputSize="large"
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        invalid={Boolean(error)}
        aria-describedby={describedBy(messageId, { error, hint })}
        aria-required={required || undefined}
        disabled={disabled}
      />
      <FieldFooter
        id={messageId}
        error={error}
        hint={hint}
        maxLength={maxLength}
        length={value.length}
      />
    </div>
  );
}

/** Texto longo do Figma ("Entrada" 96px), com o mesmo rodapé e contador do campo de uma linha. */
function TextAreaField({
  id,
  label,
  value,
  error,
  hint,
  maxLength,
  required = false,
  disabled,
  onChange,
}: FieldProps) {
  const messageId = `${id}-message`;
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <textarea
        id={id}
        rows={3}
        value={value}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        className={cn('input', styles.textarea, error && 'input--invalid')}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(messageId, { error, hint })}
        aria-required={required || undefined}
        disabled={disabled}
      />
      <FieldFooter
        id={messageId}
        error={error}
        hint={hint}
        maxLength={maxLength}
        length={value.length}
      />
    </div>
  );
}

/**
 * Figma: "Dados do projeto" (551:12241). Escolher o desafio já cria o projeto no backend;
 * "Cadastrar projeto" valida tudo e conclui o cadastro (desafio -> dados -> categoria). O contrato
 * não tem rascunho: o botão "Salvar rascunho" do Figma foi retirado.
 */
export function ProjectForm({
  teamId,
  options,
  initialValues,
  hasProject = false,
  declarationRegistered = false,
  disabled = false,
  textsOnly = false,
  onRegistered,
  onClosed,
  mode = 'register',
}: ProjectFormProps) {
  const editing = mode === 'edit';
  const [values, setValues] = useState<ProjectFormValues>(initialValues);
  const [errors, setErrors] = useState<ProjectFormErrors>({});
  const [projectCreated, setProjectCreated] = useState(hasProject);
  const selectChallenge = useSelectProjectChallenge(teamId);
  const register = useRegisterProject(teamId);
  const titleId = useId();
  const baseId = useId();
  const fieldId = (field: keyof ProjectFormValues) => `${baseId}-${field}`;

  const categoryOptions = useMemo(() => toCategoryOptions(options.categories), [options]);
  const sdgOptions = useMemo(() => toSdgOptions(options.challenges), [options]);
  const selected = options.challenges.find((item) => String(item.id) === values.challengeId);
  const busy = register.isPending;
  const locked = disabled || busy;
  const hasChallenge = Boolean(values.challengeId);
  const detailsDisabled = disabled || !hasChallenge;
  const categoryDisabled = disabled || textsOnly || (!projectCreated && !hasChallenge);

  function update<K extends keyof ProjectFormValues>(key: K, value: ProjectFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function handleChallengeChange(challengeId: string) {
    update('challengeId', challengeId);
    if (!challengeId || disabled) return;
    selectChallenge.mutate(Number(challengeId), {
      onSuccess: () => setProjectCreated(true),
      onError: (error) => handleApiError(error, 'Não foi possível selecionar o desafio.'),
    });
  }

  function showErrors(found: ProjectFormErrors) {
    setErrors(found);
    const first = firstInvalidField(found);
    if (first) document.getElementById(fieldId(first))?.focus();
  }

  function handleApiError(error: unknown, fallback: string) {
    const closing = projectClosingCode(error);
    if (closing) onClosed?.(closing);
    // Prazo vencido: desafio e eixo travam e não podem mostrar uma escolha que não foi salva.
    if (closing === 'formation_closed')
      setValues((current) => ({
        ...current,
        challengeId: initialValues.challengeId,
        categoryId: initialValues.categoryId,
      }));
    const field = projectErrorField(error);
    const message = describeProjectError(error, fallback);
    const found = field ? { [field]: message } : projectDetailErrors(error);
    if (Object.keys(found).length > 0) showErrors(found);
    else notify.error(message);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked) return;
    const found = validateProjectForm(values, declarationRegistered, textsOnly);
    if (Object.keys(found).length > 0) {
      showErrors(found);
      return;
    }
    register.mutate(
      { ...toProjectWrite(values), textsOnly },
      {
        onSuccess: (project) => {
          notify.success(
            editing
              ? 'Dados do projeto atualizados.'
              : 'Projeto cadastrado. Agora a equipe já pode acompanhar as etapas.',
          );
          onRegistered(project);
        },
        onError: (error) =>
          handleApiError(
            error,
            editing
              ? 'Não foi possível salvar as alterações.'
              : 'Não foi possível cadastrar o projeto.',
          ),
      },
    );
  }

  return (
    <section className={styles.card} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.cardTitle}>
        Dados do projeto
      </h2>
      <p className={styles.text}>
        Campos com * são obrigatórios. Os dados podem ser editados após o cadastro.
      </p>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <fieldset className={styles.form} disabled={disabled}>
          <div className={styles.row}>
            <Select
              id={fieldId('challengeId')}
              className={cn(styles.field, styles.challenge)}
              label="Objetivo de Desenvolvimento Sustentável *"
              placeholder="Selecione a ODS"
              options={sdgOptions}
              value={values.challengeId}
              onChange={(event) => handleChallengeChange(event.target.value)}
              error={errors.challengeId}
              hint={
                selected &&
                `Curso do desafio: ${selected.course.name}
${selected.description}`
              }
              disabled={textsOnly}
              aria-required="true"
            />
            <Select
              id={fieldId('categoryId')}
              className={styles.field}
              label="Eixo temático *"
              placeholder="Selecione o eixo temático"
              options={categoryOptions}
              value={values.categoryId}
              onChange={(event) => update('categoryId', event.target.value)}
              error={errors.categoryId}
              disabled={categoryDisabled}
              aria-required="true"
            />
          </div>

          <TextField
            id={fieldId('title')}
            label="Título do projeto *"
            value={values.title}
            onChange={(value) => update('title', value)}
            error={errors.title}
            hint="Use um título claro e objetivo. Até 200 caracteres."
            maxLength={PROJECT_TITLE_MAX}
            disabled={detailsDisabled}
            required
          />

          <TextAreaField
            id={fieldId('summary')}
            label="Resumo da proposta *"
            hint="Apresente a solução e seu impacto esperado. Até 1.000 caracteres."
            maxLength={PROJECT_SUMMARY_MAX}
            value={values.summary}
            onChange={(value) => update('summary', value)}
            error={errors.summary}
            disabled={detailsDisabled}
            required
          />

          <div className={styles.row}>
            <TextAreaField
              id={fieldId('problem')}
              label="Problema identificado"
              maxLength={PROJECT_TEXT_MAX}
              value={values.problem}
              onChange={(value) => update('problem', value)}
              error={errors.problem}
              disabled={detailsDisabled}
            />
            <TextAreaField
              id={fieldId('objective')}
              label="Objetivo geral"
              maxLength={PROJECT_TEXT_MAX}
              value={values.objective}
              onChange={(value) => update('objective', value)}
              error={errors.objective}
              disabled={detailsDisabled}
            />
          </div>

          <TextAreaField
            id={fieldId('methodology')}
            label="Metodologia e plano de desenvolvimento"
            hint="Descreva como a equipe pretende pesquisar, desenvolver e validar a solução."
            maxLength={PROJECT_TEXT_MAX}
            value={values.methodology}
            onChange={(value) => update('methodology', value)}
            error={errors.methodology}
            disabled={detailsDisabled}
          />

          <div className={styles.row}>
            <TextField
              id={fieldId('targetAudience')}
              label="Público beneficiado"
              value={values.targetAudience}
              onChange={(value) => update('targetAudience', value)}
              maxLength={PROJECT_SHORT_MAX}
              error={errors.targetAudience}
              disabled={detailsDisabled}
            />
            <TextField
              id={fieldId('location')}
              label="Local de aplicação"
              value={values.location}
              onChange={(value) => update('location', value)}
              maxLength={PROJECT_SHORT_MAX}
              error={errors.location}
              disabled={detailsDisabled}
            />
          </div>

          <div className={styles.row}>
            <TextField
              id={fieldId('advisorName')}
              label="Docente orientadora (opcional)"
              value={values.advisorName}
              onChange={(value) => update('advisorName', value)}
              maxLength={PROJECT_ADVISOR_MAX}
              error={errors.advisorName}
              disabled={detailsDisabled}
            />
            <TextField
              id={fieldId('advisorEmail')}
              type="email"
              label="E-mail da orientadora"
              value={values.advisorEmail}
              onChange={(value) => update('advisorEmail', value)}
              error={errors.advisorEmail}
              disabled={detailsDisabled}
            />
          </div>

          <TextField
            id={fieldId('referenceUrl')}
            type="url"
            label="Link de referência (opcional)"
            placeholder="https://"
            value={values.referenceUrl}
            onChange={(value) => update('referenceUrl', value)}
            error={errors.referenceUrl}
            hint="Repositório, pesquisa inicial ou material complementar da proposta."
            disabled={detailsDisabled}
          />

          <div className={styles.divider} />

          <p className={styles.text}>
            Estas informações aparecem na vitrine pública do projeto. O e-mail da orientação não é
            divulgado.
          </p>

          {!declarationRegistered && (
            <Checkbox
              id={fieldId('accepted')}
              className={styles.declaration}
              label="Declaro que os integrantes revisaram a proposta e estão de acordo com o regulamento e com o uso acadêmico dos dados do projeto."
              checked={values.accepted}
              onChange={(event) => update('accepted', event.target.checked)}
              error={errors.accepted}
            />
          )}

          <div className={styles.actions}>
            <p className={styles.caption} aria-live="polite">
              {editing
                ? 'As alterações ficam visíveis na vitrine pública.'
                : 'Preenchimento em andamento · Ainda não cadastrado'}
            </p>
            <div className={styles.buttons}>
              <Button
                type="submit"
                size="large"
                className={styles.action}
                loading={register.isPending}
              >
                {editing ? 'Salvar alterações' : 'Cadastrar projeto'}
              </Button>
            </div>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
