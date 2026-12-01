import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, ButtonLink, Select, TextField, notify } from '@/shared/ui';
import { SetupCard, SetupContext, SetupFooter } from '../components/setup/SetupParts';
import styles from '../components/setup/Setup.module.css';
import { useAdminEdition } from '../hooks/useAdminEdition';
import { EvaluatorLinkError, useActiveCourses, useCreateEvaluator } from '../hooks/useEvaluators';
import { useSetupHeader } from '../hooks/useSetupHeader';
import { editionLabel } from '../lib/editions';
import { describeSetupError, setupErrorCode } from '../lib/errors';
import {
  EVALUATORS_PATH,
  validateEvaluatorForm,
  type EvaluatorFormValues,
} from '../lib/evaluators';

/** Cadastro de avaliador externo e vínculo com a edição (RF11). */
export function EvaluatorInvitePage() {
  useSetupHeader('Cadastrar avaliador externo', 'AVALIADORES');
  const navigate = useNavigate();
  const { edition, editions } = useAdminEdition();
  const courses = useActiveCourses();
  const create = useCreateEvaluator();
  const [values, setValues] = useState<Partial<EvaluatorFormValues>>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // A edição padrão chega com a lista de edições; até o primeiro ajuste, o formulário a segue.
  const form: EvaluatorFormValues = {
    name: '',
    email: '',
    password: '',
    institution: '',
    courseId: '',
    editionId: edition && edition.status !== 'CLOSED' ? String(edition.id) : '',
    ...values,
  };
  const errors = validateEvaluatorForm(form);
  const field = (name: keyof EvaluatorFormValues) => ({
    value: form[name],
    error: submitted ? errors[name] : undefined,
    onChange: (event: { target: { value: string } }) => {
      setValues((current) => ({ ...current, [name]: event.target.value }));
      setSubmitError(null);
    },
  });
  const selectedEdition = editions.find((item) => String(item.id) === form.editionId);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length > 0 || create.isPending) return;
    try {
      const created = await create.mutateAsync({
        editionId: Number(form.editionId),
        courseId: form.courseId ? Number(form.courseId) : null,
        input: {
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          password: form.password,
          institution: form.institution.trim() || null,
        },
      });
      notify.success(`${created.evaluator.name} cadastrado e vinculado à edição.`);
      navigate(EVALUATORS_PATH);
    } catch (error) {
      if (error instanceof EvaluatorLinkError) {
        setSubmitError(
          'A conta foi criada, mas o vínculo falhou. Use “Vincular avaliador existente” na listagem.',
        );
        return;
      }
      setSubmitError(
        setupErrorCode(error) === 'email_taken'
          ? 'Já existe usuário com este e-mail. Use “Vincular avaliador existente” na listagem.'
          : describeSetupError(error, 'Não foi possível cadastrar o avaliador. Tente novamente.'),
      );
    }
  }

  return (
    <form className={styles.page} onSubmit={handleSubmit} noValidate>
      <SetupContext
        crumbs={[
          { label: 'Início', to: '/admin' },
          { label: 'Avaliadores', to: EVALUATORS_PATH },
          { label: 'Cadastrar avaliador externo' },
        ]}
        description="Crie a conta de um profissional e vincule sua participação à edição."
      />

      <SetupCard title="Dados do avaliador" subtitle="Campos com * são obrigatórios.">
        <div className={styles.fields}>
          <TextField label="Nome completo *" maxLength={150} {...field('name')} />
          <div className={styles.row}>
            <TextField label="E-mail *" type="email" maxLength={254} {...field('email')} />
            <TextField
              label="Senha inicial *"
              type="password"
              autoComplete="new-password"
              {...field('password')}
            />
          </div>
          <TextField label="Instituição ou organização" maxLength={150} {...field('institution')} />
          <div className={styles.row}>
            <Select
              label="Edição *"
              placeholder="Selecione a edição"
              options={editions
                .filter((item) => item.status !== 'CLOSED')
                .map((item) => ({ value: String(item.id), label: editionLabel(item, editions) }))}
              {...field('editionId')}
            />
            <Select
              label="Abrangência"
              options={[
                { value: '', label: 'Todos os cursos da edição' },
                ...(courses.data ?? []).map((c) => ({ value: String(c.id), label: c.name })),
              ]}
              {...field('courseId')}
            />
          </div>
        </div>
        <div className={styles.actions}>
          <div className={styles.buttons}>
            <ButtonLink to={EVALUATORS_PATH} variant="secondary" size="large">
              Cancelar
            </ButtonLink>
            <Button type="submit" size="large" loading={create.isPending}>
              Cadastrar avaliador
            </Button>
          </div>
          {submitError && (
            <p role="alert" className={styles.actionsError}>
              {submitError}
            </p>
          )}
        </div>
      </SetupCard>

      <SetupFooter edition={selectedEdition} />
    </form>
  );
}
