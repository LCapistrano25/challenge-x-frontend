import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { getFieldErrors } from '@/shared/lib/api-error';
import {
  Alert,
  Badge,
  Button,
  IconFlag,
  Modal,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  notify,
  CourseLabel,
} from '@/shared/ui';
import {
  createChallenge,
  updateChallenge,
  type Challenge,
  type Edition,
} from '../api/editions.api';
import {
  useChallenges,
  useCourses,
  useEditionSdgs,
  useInvalidateEdition,
} from '../hooks/useEditions';
import { describeSetupError } from '../lib/errors';
import { QueryState, Section } from './Section';
import styles from './Admin.module.css';

/** Desafios da edição (RF05): um curso e uma ODS habilitada por desafio. */
export function ChallengesSection({
  edition,
  onNeedSdgs,
}: {
  edition: Edition;
  /** Leva o usuário até onde as ODS são habilitadas (a aba ODS), quando não há nenhuma. */
  onNeedSdgs?: () => void;
}) {
  const query = useChallenges(edition.id);
  const courses = useCourses();
  const sdgs = useEditionSdgs(edition.id);
  const invalidate = useInvalidateEdition();
  const locked = edition.status === 'CLOSED';
  const [editing, setEditing] = useState<Challenge | null | undefined>(undefined);
  const noSdgs = sdgs.isSuccess && sdgs.data.length === 0;

  const toggle = useMutation({
    mutationFn: (c: Challenge) => updateChallenge(c.id, { active: !c.active }),
    onSuccess: (c) => {
      notify.success(c.active ? 'Desafio ativado.' : 'Desafio desativado.');
      void invalidate();
    },
    onError: (error) => notify.error(describeSetupError(error, 'Não foi possível atualizar.')),
  });

  return (
    <Section
      title="Desafios"
      description="Desafios propostos por curso e ODS para as equipes escolherem."
      actions={
        <Button onClick={() => setEditing(null)} disabled={locked || !sdgs.isSuccess || noSdgs}>
          Novo desafio
        </Button>
      }
    >
      {noSdgs && (
        <Alert tone="warning" title="Nenhuma ODS habilitada">
          Habilite ao menos uma ODS na edição antes de cadastrar desafios.
        </Alert>
      )}
      <QueryState
        query={query}
        loadingLabel="Carregando desafios"
        errorTitle="Não foi possível carregar os desafios."
        isEmpty={(d) => d.length === 0}
        emptyTitle="Nenhum desafio cadastrado"
        emptyIcon={<IconFlag size={26} />}
        emptyDescription="Cada desafio combina um curso e uma ODS habilitada. Cadastre ao menos um, de curso e ODS ativos, para poder publicar o edital."
        emptyNote={
          <>
            {edition.status === 'SETUP' && <Badge tone="warning">Obrigatório para publicar</Badge>}
            {sdgs.isSuccess && courses.isSuccess && (
              <p className={styles.muted}>
                {sdgs.data.length} ODS habilitadas · {courses.data.length} cursos ativos
              </p>
            )}
          </>
        }
        emptyAction={
          noSdgs && onNeedSdgs ? (
            <Button variant="secondary" onClick={onNeedSdgs}>
              Habilitar ODS
            </Button>
          ) : (
            <Button onClick={() => setEditing(null)} disabled={locked || !sdgs.isSuccess || noSdgs}>
              Cadastrar primeiro desafio
            </Button>
          )
        }
      >
        {(challenges) => (
          <div className={styles.tableWrap}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>Curso</TableHeader>
                  <TableHeader>ODS</TableHeader>
                  <TableHeader>Descrição</TableHeader>
                  <TableHeader>Status</TableHeader>
                  <TableHeader>Ações</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {challenges.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <CourseLabel name={c.course.name} />
                    </TableCell>
                    <TableCell>
                      ODS {c.sdg.number} — {c.sdg.title}
                    </TableCell>
                    <TableCell>{c.description}</TableCell>
                    <TableCell>
                      <Badge tone={c.active ? 'success' : 'neutral'}>
                        {c.active ? 'Ativo' : 'Inativo'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className={styles.actions}>
                        <Button
                          size="small"
                          variant="secondary"
                          disabled={locked || !sdgs.isSuccess}
                          onClick={() => setEditing(c)}
                          aria-label={`Editar desafio ${c.id}`}
                        >
                          Editar
                        </Button>
                        <Button
                          size="small"
                          variant="secondary"
                          disabled={locked || toggle.isPending}
                          onClick={() => toggle.mutate(c)}
                          aria-label={`${c.active ? 'Desativar' : 'Ativar'} desafio ${c.id}`}
                        >
                          {c.active ? 'Desativar' : 'Ativar'}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </QueryState>

      {editing !== undefined && sdgs.isSuccess && (
        <ChallengeDialog
          editionId={edition.id}
          challenge={editing}
          sdgOptions={sdgs.data.map((s) => ({
            value: String(s.id),
            label: `ODS ${s.number} — ${s.title}`,
          }))}
          onClose={() => setEditing(undefined)}
        />
      )}
    </Section>
  );
}

function ChallengeDialog({
  editionId,
  challenge,
  sdgOptions,
  onClose,
}: {
  editionId: number;
  challenge: Challenge | null;
  sdgOptions: { value: string; label: string }[];
  onClose: () => void;
}) {
  const courses = useCourses();
  const invalidate = useInvalidateEdition();
  const [courseId, setCourseId] = useState(challenge ? String(challenge.course.id) : '');
  const [sdgId, setSdgId] = useState(challenge ? String(challenge.sdg.id) : '');
  const [description, setDescription] = useState(challenge?.description ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = useMutation({
    mutationFn: () => {
      const input = {
        course_id: Number(courseId),
        sdg_id: Number(sdgId),
        description: description.trim(),
      };
      return challenge ? updateChallenge(challenge.id, input) : createChallenge(editionId, input);
    },
    onSuccess: () => {
      notify.success(challenge ? 'Desafio atualizado.' : 'Desafio cadastrado.');
      void invalidate();
      onClose();
    },
    onError: (error) => {
      const fields = getFieldErrors(error);
      if (Object.keys(fields).length) setErrors(fields);
      else notify.error(describeSetupError(error, 'Não foi possível salvar o desafio.'));
    },
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!courseId) next.course_id = 'Selecione o curso.';
    if (!sdgId) next.sdg_id = 'Selecione a ODS.';
    if (!description.trim()) next.description = 'Descreva o desafio.';
    setErrors(next);
    if (Object.keys(next).length === 0) save.mutate();
  }

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={challenge ? 'Editar desafio' : 'Novo desafio'}
    >
      <form className={styles.stack} onSubmit={handleSubmit} noValidate>
        <Select
          label="Curso *"
          placeholder={courses.isPending ? 'Carregando cursos…' : 'Selecione o curso'}
          options={(courses.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))}
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          error={
            errors.course_id ??
            (courses.isError ? 'Não foi possível carregar os cursos.' : undefined)
          }
        />
        <Select
          label="ODS *"
          placeholder="Selecione a ODS"
          options={sdgOptions}
          value={sdgId}
          onChange={(e) => setSdgId(e.target.value)}
          error={errors.sdg_id}
        />
        <Textarea
          label="Descrição *"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          error={errors.description}
        />
        <div className={styles.dialogActions}>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" loading={save.isPending}>
            Salvar
          </Button>
        </div>
      </form>
    </Modal>
  );
}
