import { useParams } from 'react-router-dom';
import { editionLabel } from '@/features/public-panel';
import { usePageHeader } from '@/shared/lib/page-header';
import { Alert, Avatar, Badge, ButtonLink, Spinner, CourseLabel } from '@/shared/ui';
import { FinalQueryError } from '../components/FinalQueryError';
import { useFinalEvaluation } from '../hooks/useFinalEvaluation';
import { evaluatePath } from '../lib/final-evaluation';
import type { FinalEvaluation } from '../types';
import styles from '../components/FinalEvaluation.module.css';

function describeEvaluation(evaluation: FinalEvaluation | null) {
  if (!evaluation) return 'Não iniciada';
  return evaluation.status === 'EVALUATED' ? 'Finalizada' : 'Rascunho salvo';
}

/**
 * Detalhe do projeto finalista para o avaliador externo (task #17, RF42/RF43): identidade pública
 * do projeto, formulário final e situação da sua avaliação.
 * Fonte: GET /api/evaluator/finalists/{project_id}/final-evaluation.
 */
export function FinalistProjectDetailPage() {
  usePageHeader('Projeto finalista', 'Conheça o projeto antes de avaliar.');
  const projectId = Number(useParams().projectId);
  const detail = useFinalEvaluation(projectId);

  if (detail.isLoading) return <Spinner label="Carregando o projeto..." />;

  if (!detail.data) {
    return (
      <FinalQueryError
        error={detail.error}
        what="o projeto"
        onRetry={() => void detail.refetch()}
      />
    );
  }

  const { project, form, evaluation } = detail.data;
  const evaluated = evaluation?.status === 'EVALUATED';

  return (
    <div className={`page-flush ${styles.page}`}>
      <ButtonLink to="/avaliador" variant="ghost" className={styles.back}>
        ← Voltar aos projetos finalistas
      </ButtonLink>

      <p className={styles.eyebrow}>
        Avaliador externo · Edição {project.edition.year}.{project.edition.semester}
      </p>
      <div className={styles.headRow}>
        <div>
          <h2 id="finalist-title" className={styles.title}>
            {project.title}
          </h2>
          <p className={styles.muted}>
            {project.edition.name ?? `Desafio X ${editionLabel(project.edition)}`} · Etapa final
          </p>
        </div>
        <div className={styles.actions}>
          <Badge tone={evaluated ? 'success' : 'progress'}>{describeEvaluation(evaluation)}</Badge>
          <ButtonLink to={evaluatePath(project.id)}>
            {evaluated ? 'Ver avaliação' : evaluation ? 'Continuar avaliação' : 'Avaliar projeto'}
          </ButtonLink>
        </div>
      </div>

      <div className={styles.columns}>
        <div className={styles.stack}>
          <section className={styles.card} aria-labelledby="about-title">
            <h3 id="about-title" className={styles.title}>
              Sobre o projeto
            </h3>
            <p className={styles.text}>{project.summary}</p>
          </section>

          <section className={styles.card} aria-labelledby="members-title">
            <h3 id="members-title" className={styles.title}>
              Integrantes
            </h3>
            {project.members.length > 0 ? (
              <ul className={styles.people}>
                {project.members.map((member) => (
                  <li key={member.name}>
                    <Avatar name={member.name} />
                    {member.name}
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.muted}>Integrantes não informados.</p>
            )}
          </section>
        </div>

        <div className={styles.stack}>
          <section className={styles.card} aria-labelledby="academic-title">
            <h3 id="academic-title" className={styles.title}>
              Informações acadêmicas
            </h3>
            <dl className={styles.info}>
              <dt>Curso</dt>
              <dd>
                <CourseLabel name={project.course.name} />
              </dd>
              <dt>Objetivo de Desenvolvimento Sustentável</dt>
              <dd>
                <Badge tone="brand">ODS {project.sdg.number}</Badge> {project.sdg.title}
              </dd>
              {project.category && (
                <>
                  <dt>Categoria</dt>
                  <dd>{project.category.name}</dd>
                </>
              )}
            </dl>
          </section>

          <section className={styles.card} aria-labelledby="final-form-title">
            <h3 id="final-form-title" className={styles.title}>
              {form.title ?? 'Avaliação final'}
            </h3>
            <p className={styles.muted}>
              {form.questions.length === 1
                ? '1 pergunta no formulário.'
                : `${form.questions.length} perguntas no formulário.`}
            </p>
          </section>
        </div>
      </div>

      <Alert tone="info" title="Projeto atribuído à sua avaliação">
        Registre seu parecer no formulário de avaliação conforme os critérios da etapa.
      </Alert>
    </div>
  );
}
