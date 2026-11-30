import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, ButtonLink, Select, Spinner, TextField, notify } from '@/shared/ui';
import { SetupCard, SetupContext, SetupFooter } from '../components/setup/SetupParts';
import styles from '../components/setup/Setup.module.css';
import { useAdminEdition } from '../hooks/useAdminEdition';
import {
  useActiveCourses,
  useEditionEvaluators,
  useUpdateEvaluatorLink,
} from '../hooks/useEvaluators';
import { useSetupHeader } from '../hooks/useSetupHeader';
import { editionLabel } from '../lib/editions';
import { describeSetupError } from '../lib/errors';
import { EVALUATORS_PATH } from '../lib/evaluators';
import type { AdminCourse, AdminEdition, EditionEvaluator } from '../types';

/** Abrangência do vínculo de um avaliador com a edição (RF11). */
export function EvaluatorManagePage() {
  useSetupHeader('Gerenciar avaliador', 'AVALIADORES');
  const { linkId } = useParams();
  const editionState = useAdminEdition();
  const { edition, editions } = editionState;
  const evaluators = useEditionEvaluators(edition?.id);
  const courses = useActiveCourses();

  const link = (evaluators.data ?? []).find((item) => item.id === Number(linkId));
  const crumbs = [
    { label: 'Início', to: '/admin' },
    { label: 'Avaliadores', to: EVALUATORS_PATH },
    { label: 'Gerenciar avaliador' },
  ];
  const failed = [editionState, evaluators].find((item) => item.isError);
  const loading = editionState.isLoading || (edition !== undefined && evaluators.isPending);

  if (failed || loading || !edition || !link) {
    return (
      <div className={styles.page}>
        <SetupContext crumbs={crumbs} description="Participação na edição." />
        {loading ? (
          <div className={styles.state}>
            <Spinner label="Carregando o avaliador…" />
          </div>
        ) : (
          <Alert
            tone={failed ? 'danger' : 'info'}
            title={
              failed
                ? 'Não foi possível carregar o avaliador.'
                : 'Avaliador não encontrado nesta edição.'
            }
            action={
              <ButtonLink to={EVALUATORS_PATH} size="small" variant="secondary">
                Voltar aos avaliadores
              </ButtonLink>
            }
          >
            {failed
              ? describeSetupError(failed.error, 'Verifique sua conexão e tente novamente.')
              : 'O vínculo pode pertencer a outra edição; confira a edição atual no cabeçalho.'}
          </Alert>
        )}
        <SetupFooter edition={edition} />
      </div>
    );
  }

  return (
    <ManageForm
      // Recomeça o formulário quando o vínculo salvo muda.
      key={`${link.id}:${link.updated_at}`}
      crumbs={crumbs}
      edition={edition}
      editions={editions}
      link={link}
      courses={courses.data ?? []}
    />
  );
}

function ManageForm({
  crumbs,
  edition,
  editions,
  link,
  courses,
}: {
  crumbs: { label: string; to?: string }[];
  edition: AdminEdition;
  editions: AdminEdition[];
  link: EditionEvaluator;
  courses: AdminCourse[];
}) {
  const navigate = useNavigate();
  const save = useUpdateEvaluatorLink();
  const editable = edition.status !== 'CLOSED';
  const saved = link.course ? String(link.course.id) : '';
  const [courseId, setCourseId] = useState(saved);
  const dirty = courseId !== saved;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!dirty || save.isPending) return;
    save.mutate(
      {
        editionId: edition.id,
        evaluatorId: link.evaluator.user_id,
        courseId: courseId ? Number(courseId) : null,
      },
      {
        onSuccess: () => {
          notify.success('Vínculo do avaliador salvo.');
          navigate(EVALUATORS_PATH);
        },
      },
    );
  }

  return (
    <form className={styles.page} onSubmit={handleSubmit} noValidate>
      <SetupContext
        crumbs={crumbs}
        description={[link.evaluator.name, link.evaluator.institution, link.evaluator.email]
          .filter(Boolean)
          .join(' • ')}
      />

      <SetupCard title="Participação na edição">
        <div className={styles.fields}>
          <div className={styles.row}>
            <TextField label="Edição" value={editionLabel(edition, editions)} readOnly disabled />
            <Select
              label="Abrangência"
              value={courseId}
              options={[
                { value: '', label: 'Todos os cursos da edição' },
                ...courses.map((course) => ({ value: String(course.id), label: course.name })),
              ]}
              disabled={!editable}
              hint="Restringe os projetos finalistas que o avaliador recebe."
              onChange={(event) => setCourseId(event.target.value)}
            />
          </div>
        </div>
      </SetupCard>

      {editable && (
        <div className={styles.actions}>
          <div className={styles.buttons}>
            <ButtonLink to={EVALUATORS_PATH} variant="secondary" size="large">
              Cancelar
            </ButtonLink>
            <Button type="submit" size="large" loading={save.isPending} disabled={!dirty}>
              Salvar vínculo
            </Button>
          </div>
          {save.isError && (
            <p role="alert" className={styles.actionsError}>
              {describeSetupError(save.error, 'Não foi possível salvar o vínculo.')}
            </p>
          )}
        </div>
      )}

      <SetupFooter edition={edition} />
    </form>
  );
}
