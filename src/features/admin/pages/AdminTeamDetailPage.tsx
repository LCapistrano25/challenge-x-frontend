import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getApiError } from '@/shared/lib/api-error';
import { usePageHeader } from '@/shared/lib/page-header';
import {
  Alert,
  Button,
  ButtonLink,
  IconAlert,
  IconInfo,
  Modal,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TextField,
  Textarea,
  notify,
  CourseLabel,
} from '@/shared/ui';
import { FinalFeedbackSection } from '@/features/evaluations';
import { ProjectHistory, useProjectDeliverables, useTeamProject } from '@/features/projects';
import { useTeam, type Team } from '@/features/teams';
import { extendTeamDeadline } from '../api/deadlines.api';
import { TeamExtensionHistory } from '../components/ExtensionHistory';
import { ExtensionDialog } from '../components/ExtensionDialog';
import { ProjectEvaluationsSection } from '../components/ProjectEvaluationsSection';
import { endOfDayIso, formatDay, toDateInput } from '../lib/dates';
import { useDisqualifyTeam } from '../hooks/useAdminTeams';
import { useEdition } from '../hooks/useEditions';
import {
  SITUATION_LABEL,
  SITUATION_TONE,
  describeDisqualifyError,
  teamStanding,
} from '../lib/teams';
import styles from './AdminTeams.module.css';

const REASON_LIMIT = 500;

const DELIVERY_LABEL = {
  NOT_SUBMITTED: 'Não enviada',
  SUBMITTED: 'Enviada',
  NOT_DELIVERED: 'Não entregue',
} as const;

/**
 * Detalhes da equipe (Figma: 04 - Administrador › "Detalhes da equipe" e "Desclassificar equipe").
 * Compõe GET /api/teams/{id}, o projeto e as entregas; a desclassificação é um diálogo com motivo obrigatório
 * e confirmação pelo nome da equipe (RF13).
 */
export function AdminTeamDetailPage() {
  const { teamId = '' } = useParams();
  const id = Number(teamId);
  const { data, isLoading, isError, error, refetch } = useTeam(id > 0 ? id : undefined);

  usePageHeader('Detalhes da equipe', 'Consulte a equipe, o projeto e as entregas da edição.');

  if (isLoading) return <Spinner label="Carregando a equipe…" />;
  if (isError || !data) {
    const notFound = getApiError(error)?.status === 404;
    return (
      <Alert
        tone="danger"
        title={notFound ? 'Equipe não encontrada' : 'Não foi possível carregar a equipe'}
        action={
          notFound ? (
            <ButtonLink to="/admin/equipes" size="small" variant="secondary">
              Voltar para a listagem
            </ButtonLink>
          ) : (
            <Button size="small" variant="secondary" onClick={() => void refetch()}>
              Tentar de novo
            </Button>
          )
        }
      >
        {notFound
          ? 'Ela pode ter sido removida da edição.'
          : 'Verifique sua conexão e tente novamente.'}
      </Alert>
    );
  }

  return <TeamDetail team={data} />;
}

function TeamDetail({ team }: { team: Team }) {
  const project = useTeamProject(team.id);
  const deliverables = useProjectDeliverables(project.data?.id);
  const standing = teamStanding(team);
  const disqualify = useDisqualifyTeam(team.id);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [confirmName, setConfirmName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const disqualified = team.status === 'DISQUALIFIED';
  const edition = useEdition(team.edition_id);
  // Edição encerrada é só consulta (RN33). Enquanto não se sabe, as ações ficam escondidas.
  const closed = edition.data?.status === 'CLOSED';
  const readOnly = edition.isPending || closed;
  const canChange = !disqualified && !readOnly;
  const [extending, setExtending] = useState<{ id: number; name: string; ends_at: string } | null>(
    null,
  );
  const nameMatches = confirmName.trim().toUpperCase() === team.name.toUpperCase();
  const canConfirm = reason.trim().length > 0 && nameMatches;

  function openDialog() {
    setReason('');
    setConfirmName('');
    setFormError(null);
    setOpen(true);
  }

  function closeDialog(next: boolean) {
    if (next || disqualify.isPending) return;
    setOpen(false);
  }

  async function confirmDisqualify() {
    if (!canConfirm) {
      setFormError(
        reason.trim().length === 0
          ? 'Informe o motivo para continuar.'
          : `Digite ${team.name.toUpperCase()} para confirmar.`,
      );
      return;
    }
    try {
      await disqualify.mutateAsync({ reason: reason.trim() });
      notify.success(`Equipe ${team.name} desclassificada.`);
      setOpen(false);
    } catch (error) {
      setFormError(describeDisqualifyError(error));
    }
  }

  return (
    <section className={`page-flush ${styles.page}`} aria-label="Detalhes da equipe">
      <nav className={styles.breadcrumb} aria-label="Trilha de navegação">
        <Link to="/admin">Início</Link>
        <span aria-hidden="true">/</span>
        <Link to="/admin/equipes">Equipes e Projetos</Link>
        <span aria-hidden="true">/</span>
        <span>Detalhes da equipe</span>
      </nav>

      {closed && (
        <Alert tone="info" title="Edição encerrada: somente consulta.">
          Prazos, notas e situação da equipe não podem mais ser alterados.
        </Alert>
      )}
      <p className={styles.context}>
        {team.name} • {team.code}
      </p>

      <section className={`${styles.card} ${styles.projectCard}`} aria-label="Projeto da equipe">
        <div className={styles.projectHead}>
          <div>
            <h3 className={styles.projectTitle}>
              {project.data?.title || 'Projeto não cadastrado'}
            </h3>
            <p className={styles.cardMeta}>
              Equipe {team.name}
              {project.data?.category ? ` • Categoria ${project.data.category.name}` : ''}
            </p>
          </div>
          <span className={`${styles.tag} ${styles[SITUATION_TONE[standing]]}`}>
            {SITUATION_LABEL[standing]}
          </span>
        </div>

        {project.isError && (
          <Alert tone="danger" title="Não foi possível carregar o projeto.">
            Recarregue a página para tentar de novo.
          </Alert>
        )}
        {project.data?.summary && <p className={styles.description}>{project.data.summary}</p>}
        {project.data?.challenge && (
          <dl className={styles.projectInfo}>
            <div>
              <dt>Desafio</dt>
              <dd>{project.data.challenge.description}</dd>
            </div>
          </dl>
        )}
        {team.disqualified_at && (
          <p className={styles.description}>
            Desclassificada em {formatDay(toDateInput(team.disqualified_at))}
            {team.disqualified_by_name ? ` por ${team.disqualified_by_name}` : ''}.
          </p>
        )}
        {team.disqualification_reason && (
          <p className={styles.description}>Motivo: {team.disqualification_reason}</p>
        )}

        {canChange && (
          <div>
            <Button variant="danger" onClick={openDialog}>
              Desclassificar equipe
            </Button>
          </div>
        )}
      </section>

      <section className={styles.card} aria-label="Integrantes">
        <header className={styles.cardHead}>
          <div>
            <h3 className={styles.cardTitle}>Integrantes</h3>
            <p className={styles.cardMeta}>{team.members.length} acadêmicos vinculados</p>
          </div>
        </header>
        <Table caption="Integrantes da equipe">
          <TableHead>
            <TableRow>
              <TableHeader>Nome</TableHeader>
              <TableHeader>Papel</TableHeader>
              <TableHeader>Curso</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {team.members.map((member) => (
              <TableRow key={member.id}>
                <TableCell>{member.student.name}</TableCell>
                <TableCell>{member.role === 'LEADER' ? 'Líder' : 'Integrante'}</TableCell>
                <TableCell>
                  <CourseLabel name={member.student.course.name} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      <section className={styles.card} aria-label="Entregas do projeto">
        <header className={styles.cardHead}>
          <h3 className={styles.cardTitle}>Entregas do projeto</h3>
        </header>
        {deliverables.isError ? (
          <Alert tone="danger" title="Não foi possível carregar as entregas.">
            Recarregue a página para tentar de novo.
          </Alert>
        ) : (
          <Table caption="Entregas do projeto">
            <TableHead>
              <TableRow>
                <TableHeader>Etapa</TableHeader>
                <TableHeader>Último envio</TableHeader>
                <TableHeader>Situação</TableHeader>
                {canChange && <TableHeader>Prazo</TableHeader>}
              </TableRow>
            </TableHead>
            <TableBody>
              {(deliverables.data ?? []).map((item) => (
                <TableRow key={item.stage.id}>
                  <TableCell>{item.stage.name}</TableCell>
                  <TableCell>
                    {item.versions[0] ? formatDay(toDateInput(item.versions[0].submitted_at)) : '—'}
                  </TableCell>
                  <TableCell>{DELIVERY_LABEL[item.status]}</TableCell>
                  {canChange && (
                    <TableCell>
                      <Button
                        size="small"
                        variant="secondary"
                        aria-label={`Prorrogar prazo de ${item.stage.name}`}
                        onClick={() => setExtending(item.stage)}
                      >
                        Prorrogar prazo
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>

      <TeamExtensionHistory
        teamId={team.id}
        stages={(deliverables.data ?? []).map((item) => item.stage)}
      />

      {project.data && (
        <ProjectEvaluationsSection projectId={project.data.id} readOnly={readOnly} />
      )}

      {project.data && <FinalFeedbackSection projectId={project.data.id} />}

      {project.data && <ProjectHistory projectId={project.data.id} />}

      <div className={styles.notice}>
        <IconInfo size={20} className={styles.noticeIcon} aria-hidden="true" />
        <div>
          <p className={styles.noticeTitle}>Registro preservado</p>
          <p className={styles.noticeText}>
            Integrantes, projeto, entregas e avaliações permanecem disponíveis após uma
            desclassificação.
          </p>
        </div>
      </div>

      {extending && (
        <ExtensionDialog
          title={`Prorrogar o prazo da equipe ${team.name}`}
          description={`Etapa ${extending.name}. Cada equipe recebe uma prorrogação por etapa.`}
          endLabel="Novo prazo *"
          confirmLabel="Conceder prorrogação"
          successMessage="Prorrogação registrada."
          currentEndDay={toDateInput(extending.ends_at)}
          submit={({ endDay, reason }) =>
            extendTeamDeadline(team.id, {
              stage_id: extending.id,
              ends_at: endOfDayIso(endDay),
              reason,
            })
          }
          onClose={() => setExtending(null)}
        />
      )}

      <Modal
        open={open}
        onOpenChange={closeDialog}
        title={`Desclassificar a equipe ${team.name}?`}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => closeDialog(false)}
              disabled={disqualify.isPending}
            >
              Manter equipe
            </Button>
            <Button
              variant="danger"
              onClick={() => void confirmDisqualify()}
              loading={disqualify.isPending}
              disabled={!canConfirm}
            >
              Confirmar desclassificação
            </Button>
          </>
        }
      >
        <div className={styles.dialog}>
          <span className={styles.transition}>{SITUATION_LABEL[standing]} → Desclassificada</span>

          <div className={styles.warning}>
            <IconAlert size={20} className={styles.warningIcon} aria-hidden="true" />
            <div>
              <p className={styles.warningTitle}>Esta ação altera a elegibilidade da equipe</p>
              <p className={styles.warningText}>
                A equipe deixará de participar da classificação e da seleção de finalistas.
                Integrantes, projeto, entregas e avaliações não serão excluídos.
              </p>
            </div>
          </div>

          <Textarea
            label="Motivo da desclassificação"
            required
            value={reason}
            maxLength={REASON_LIMIT}
            placeholder="Descreva o fato e a justificativa administrativa"
            error={formError && reason.trim().length === 0 ? formError : undefined}
            onChange={(event) => {
              setReason(event.target.value);
              setFormError(null);
            }}
          />

          <TextField
            label="Confirmação da equipe"
            required
            value={confirmName}
            placeholder={`Digite ${team.name.toUpperCase()}`}
            onChange={(event) => {
              setConfirmName(event.target.value);
              setFormError(null);
            }}
          />

          {formError && reason.trim().length > 0 && (
            <p role="alert" className={styles.dialogError}>
              {formError}
            </p>
          )}
          {!canConfirm && !formError && (
            <p className={styles.dialogHint}>
              Confirmação bloqueada:{' '}
              {reason.trim().length === 0
                ? 'o motivo obrigatório ainda não foi informado.'
                : `digite ${team.name.toUpperCase()} para liberar.`}
            </p>
          )}
        </div>
      </Modal>
    </section>
  );
}
