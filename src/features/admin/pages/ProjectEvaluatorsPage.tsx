import { useState } from 'react';
import { Alert, EmptyState, Button, LoadError, Spinner, notify, CourseLabel } from '@/shared/ui';
import type { ProjectEvaluators } from '../api/assignments.api';
import { ReplaceEvaluatorDialog, type ReplaceTarget } from '../components/ReplaceEvaluatorDialog';
import { Pill } from '../components/setup/RegistryParts';
import { SetupCard, SetupContext } from '../components/setup/SetupParts';
import styles from '../components/setup/Setup.module.css';
import { useAdminEdition } from '../hooks/useAdminEdition';
import { useAssignments, useDrawEvaluators } from '../hooks/useAssignments';
import { useSetupHeader } from '../hooks/useSetupHeader';
import { describeSetupError } from '../lib/errors';
import own from './ProjectEvaluatorsPage.module.css';

const label = (p: ProjectEvaluators) => p.title || p.team.name;
const missingText = (n: number) => (n === 1 ? 'Falta 1 avaliador' : `Faltam ${n} avaliadores`);

/** /admin/distribuicao — avaliadores sorteados por projeto, carga por professor, troca e novo sorteio. */
export function ProjectEvaluatorsPage() {
  useSetupHeader('Avaliadores dos projetos', 'AVALIADORES');
  const { edition, isLoading: editionLoading, isError: editionError, refetch } = useAdminEdition();
  const query = useAssignments(edition?.id);
  const draw = useDrawEvaluators();
  const [replacing, setReplacing] = useState<ReplaceTarget | null>(null);
  const editable = edition?.status !== 'CLOSED';

  async function redraw(project: ProjectEvaluators) {
    try {
      const row = await draw.mutateAsync(project.project_id);
      if (row.missing > 0)
        notify.info(`${missingText(row.missing)}: não há outro professor ativo no curso.`);
      else notify.success('Avaliadores sorteados.');
    } catch (error) {
      notify.error(describeSetupError(error, 'Não foi possível sortear de novo.'));
    }
  }

  let content;
  if (editionLoading || (edition && query.isPending)) {
    content = (
      <div className={styles.state}>
        <Spinner label="Carregando os avaliadores…" />
      </div>
    );
  } else if (editionError || query.isError) {
    content = (
      <LoadError
        what="os avaliadores"
        onRetry={() => void (editionError ? refetch() : query.refetch())}
      >
        {describeSetupError(query.error, 'Verifique sua conexão e tente novamente.')}
      </LoadError>
    );
  } else if (!edition || !query.data || query.data.projects.length === 0) {
    content = (
      <EmptyState
        title="Nenhum projeto com avaliadores"
        description="Os projetos aparecem aqui depois do sorteio, ao fim da formação das equipes."
      />
    );
  } else {
    const { projects, teachers } = query.data;
    content = (
      <>
        <SetupCard
          title="Projetos e avaliadores"
          subtitle={`${projects.length} ${projects.length === 1 ? 'projeto' : 'projetos'} • ${query.data.needed} por projeto`}
        >
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Projeto</th>
                  <th scope="col">Curso</th>
                  <th scope="col">Avaliadores</th>
                  <th scope="col">Situação</th>
                  {editable && <th scope="col">Ações</th>}
                </tr>
              </thead>
              <tbody>
                {projects.map((project) => {
                  const unavailable = project.evaluators.some((e) => !e.available);
                  return (
                    <tr key={project.project_id}>
                      <td>
                        {project.title || 'Sem título'}
                        <span className={own.team}>{project.team.name}</span>
                      </td>
                      <td>
                        <CourseLabel name={project.course.name} />
                      </td>
                      <td>
                        <ul className={own.people}>
                          {project.evaluators.map((evaluator) => (
                            <li key={evaluator.user_id} className={own.person}>
                              <span>{evaluator.name}</span>
                              {!evaluator.available && <Pill tone="danger">Indisponível</Pill>}
                              {editable && (
                                <button
                                  type="button"
                                  className={styles.link}
                                  aria-label={`Trocar ${evaluator.name} em ${label(project)}`}
                                  onClick={() => setReplacing({ project, evaluator })}
                                >
                                  Trocar
                                </button>
                              )}
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td>
                        {project.missing > 0 ? (
                          <Pill tone="warning">{missingText(project.missing)}</Pill>
                        ) : (
                          <Pill tone="success">Completo</Pill>
                        )}
                      </td>
                      {editable && (
                        <td>
                          {(project.missing > 0 || unavailable) && (
                            <Button
                              size="small"
                              variant="secondary"
                              loading={draw.isPending && draw.variables === project.project_id}
                              aria-label={`Sortear novamente ${label(project)}`}
                              onClick={() => void redraw(project)}
                            >
                              Sortear novamente
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SetupCard>

        <SetupCard title="Carga por professor" subtitle="Projetos atribuídos a cada professor">
          <div className={styles.tableWrap}>
            <table className={`${styles.table} ${own.load}`} aria-label="Carga por professor">
              <thead>
                <tr>
                  <th scope="col">Professor</th>
                  <th scope="col">Projetos</th>
                </tr>
              </thead>
              <tbody>
                {teachers.map((teacher) => (
                  <tr key={teacher.user_id}>
                    <td>{teacher.name}</td>
                    <td>{teacher.project_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SetupCard>
      </>
    );
  }

  return (
    <div className={styles.page}>
      <SetupContext
        crumbs={[
          { label: 'Início', to: '/admin' },
          { label: 'Pessoas' },
          { label: 'Avaliadores dos projetos' },
        ]}
        description="Professores sorteados para avaliar cada projeto. Troque um avaliador ou sorteie de novo para preencher vagas."
      />
      {!editable && (
        <Alert tone="info" title="Edição encerrada: somente consulta.">
          Os avaliadores não podem mais ser trocados nem sorteados.
        </Alert>
      )}
      {content}
      <ReplaceEvaluatorDialog target={replacing} onClose={() => setReplacing(null)} />
    </div>
  );
}
