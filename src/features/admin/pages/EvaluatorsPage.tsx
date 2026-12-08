import { useState } from 'react';
import {
  Alert,
  Button,
  ButtonLink,
  EmptyState,
  IconUserPlus,
  Pagination,
  Spinner,
  TextField,
  CourseLabel,
} from '@/shared/ui';
import { LinkEvaluatorDialog } from '../components/setup/LinkEvaluatorDialog';
import registry from '../components/setup/Registry.module.css';
import { Notice, SetupCard, SetupContext, SetupFooter } from '../components/setup/SetupParts';
import styles from '../components/setup/Setup.module.css';
import { useAdminEdition } from '../hooks/useAdminEdition';
import { useEditionEvaluators } from '../hooks/useEvaluators';
import { useSetupHeader } from '../hooks/useSetupHeader';
import { editionLabel } from '../lib/editions';
import { describeSetupError } from '../lib/errors';
import { EVALUATORS_PATH, filterEvaluators } from '../lib/evaluators';

const PAGE_SIZE = 5;

/**
 * Avaliadores externos da edição (RF11): vínculos, abrangência e o vínculo de quem já está no
 * catálogo.
 */
export function EvaluatorsPage() {
  useSetupHeader('Avaliadores externos', 'AVALIADORES');
  const editionState = useAdminEdition();
  const { edition, editions } = editionState;
  const query = useEditionEvaluators(edition?.id);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [linking, setLinking] = useState(false);

  const evaluators = query.data ?? [];
  const filtered = filterEvaluators(evaluators, search);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const visible = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const editable = edition?.status !== 'CLOSED';
  const editionName = edition ? editionLabel(edition, editions) : '';

  const linkButton = editable && (
    <Button variant="secondary" size="large" onClick={() => setLinking(true)}>
      Vincular avaliador existente
    </Button>
  );

  let content;
  if (editionState.isLoading || (edition && query.isPending)) {
    content = (
      <div className={styles.state}>
        <Spinner label="Carregando os avaliadores…" />
      </div>
    );
  } else if (editionState.isError || query.isError) {
    content = (
      <Alert
        tone="danger"
        title="Não foi possível carregar os avaliadores."
        action={
          <Button size="small" variant="secondary" onClick={() => void query.refetch()}>
            Tentar de novo
          </Button>
        }
      >
        {describeSetupError(
          query.error ?? editionState.error,
          'Verifique sua conexão e tente novamente.',
        )}
      </Alert>
    );
  } else if (!edition) {
    content = (
      <EmptyState
        title="Nenhuma edição cadastrada"
        description="Cadastre uma edição para vincular avaliadores externos."
      />
    );
  } else if (evaluators.length === 0) {
    content = (
      <>
        <SetupCard title="Avaliadores da edição" subtitle="0 avaliadores vinculados">
          <div className={registry.empty}>
            <span className={registry.emptyIcon}>
              <IconUserPlus size={40} />
            </span>
            <h3 className={registry.emptyTitle}>Vincule os avaliadores da edição</h3>
            <p className={registry.emptyText}>
              Cadastre um profissional externo ou vincule alguém já existente no catálogo.
            </p>
            {editable && (
              <div className={registry.inlineButtons}>
                <ButtonLink to={`${EVALUATORS_PATH}/novo`} size="large">
                  Cadastrar avaliador externo
                </ButtonLink>
                {linkButton}
              </div>
            )}
          </div>
        </SetupCard>
        {edition.status === 'SETUP' && (
          <Notice tone="warning" title="Edição em configuração">
            Vincule os avaliadores antes da etapa final.
          </Notice>
        )}
      </>
    );
  } else {
    content = (
      <>
        <SetupCard
          title={`Avaliadores de ${edition.year}`}
          subtitle={editionName}
          aside={linkButton}
        >
          <div className={styles.filters}>
            <TextField
              label="Buscar"
              type="search"
              placeholder="Buscar nome, organização ou e-mail"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </div>

          {filtered.length === 0 ? (
            <EmptyState title="Nenhum avaliador encontrado" description="Ajuste a busca." />
          ) : (
            <div>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Nome</th>
                      <th scope="col">Organização</th>
                      <th scope="col">E-mail</th>
                      <th scope="col">Abrangência</th>
                      <th scope="col">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((item) => (
                      <tr key={item.id}>
                        <td>{item.evaluator.name}</td>
                        <td>{item.evaluator.institution ?? '—'}</td>
                        <td>{item.evaluator.email}</td>
                        <td>
                          {item.course ? (
                            <CourseLabel name={item.course.name} />
                          ) : (
                            'Todos os cursos'
                          )}
                        </td>
                        <td>
                          <ButtonLink
                            to={`${EVALUATORS_PATH}/${item.id}`}
                            variant="secondary"
                            size="small"
                            aria-label={`Gerenciar ${item.evaluator.name}`}
                          >
                            Gerenciar
                          </ButtonLink>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className={styles.tableFooter}>
                <span>
                  {(current - 1) * PAGE_SIZE + 1}–{(current - 1) * PAGE_SIZE + visible.length} de{' '}
                  {filtered.length} {filtered.length === 1 ? 'avaliador' : 'avaliadores'}
                </span>
                <Pagination page={current} pageCount={pageCount} onPageChange={setPage} />
              </div>
            </div>
          )}
        </SetupCard>
      </>
    );
  }

  return (
    <div className={styles.page}>
      <SetupContext
        crumbs={[
          { label: 'Início', to: '/admin' },
          { label: 'Avaliadores' },
          { label: 'Avaliadores externos' },
        ]}
        description={
          evaluators.length === 0 && edition && !query.isPending
            ? `Estado inicial dos vínculos • nenhum avaliador associado à edição ${edition.year}.`
            : 'Gerencie os avaliadores vinculados à edição.'
        }
        action={
          editable && edition && evaluators.length > 0 ? (
            <ButtonLink to={`${EVALUATORS_PATH}/novo`} size="large">
              Cadastrar avaliador
            </ButtonLink>
          ) : undefined
        }
      />

      {edition && !editable && (
        <Notice tone="info" title="Vínculos somente para consulta">
          A edição está encerrada; os vínculos não podem ser alterados.
        </Notice>
      )}

      {content}

      {edition && (
        <LinkEvaluatorDialog
          open={linking}
          onOpenChange={setLinking}
          edition={edition}
          linked={evaluators}
        />
      )}

      <SetupFooter edition={edition} />
    </div>
  );
}
