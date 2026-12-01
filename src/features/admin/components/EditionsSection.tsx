import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { getApiError } from '@/shared/lib/api-error';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Input,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  notify,
} from '@/shared/ui';
import {
  closeEdition,
  createEdition,
  fetchEditions,
  publishEdition,
  updateEdition,
  type Edition,
} from '../api/editions.api';

const statusLabels = {
  SETUP: 'Em configuração',
  PUBLISHED: 'Publicada',
  IN_PROGRESS: 'Em andamento',
  CLOSED: 'Encerrada',
};

function statusTone(status: Edition['status']) {
  if (status === 'PUBLISHED' || status === 'IN_PROGRESS') return 'success';
  if (status === 'CLOSED') return 'neutral';
  return 'warning';
}

export function EditionsSection() {
  const queryClient = useQueryClient();
  const editionsQuery = useQuery({
    queryKey: ['admin', 'editions'],
    queryFn: fetchEditions,
  });

  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [semester, setSemester] = useState<'1' | '2'>('1');
  const [name, setName] = useState('');
  const [selectedEdition, setSelectedEdition] = useState<Edition | null>(null);
  const [minMembers, setMinMembers] = useState('3');
  const [maxMembers, setMaxMembers] = useState('5');
  const [noticeFile, setNoticeFile] = useState<File | null>(null);
  const [closeText, setCloseText] = useState('');

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'editions'] });

  const createMutation = useMutation({
    mutationFn: createEdition,
    onSuccess: () => {
      notify.success('Edição criada com sucesso.');
      setName('');
      void refresh();
    },
    onError: (error) =>
      notify.error(getApiError(error)?.message || 'Não foi possível criar a edição.'),
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: number;
      input: { name?: string | null; min_members?: number; max_members?: number };
    }) => updateEdition(id, input),
    onSuccess: () => {
      notify.success('Edição atualizada.');
      setSelectedEdition(null);
      void refresh();
    },
    onError: (error) =>
      notify.error(getApiError(error)?.message || 'Não foi possível atualizar a edição.'),
  });

  const publishMutation = useMutation({
    mutationFn: ({ id, file }: { id: number; file: File }) => publishEdition(id, file),
    onSuccess: () => {
      notify.success('Edital publicado com sucesso.');
      setNoticeFile(null);
      void refresh();
    },
    onError: (error) =>
      notify.error(getApiError(error)?.message || 'Não foi possível publicar o edital.'),
  });

  const closeMutation = useMutation({
    mutationFn: closeEdition,
    onSuccess: () => {
      notify.success('Edição encerrada.');
      setSelectedEdition(null);
      setCloseText('');
      void refresh();
    },
    onError: (error) =>
      notify.error(getApiError(error)?.message || 'Não foi possível encerrar a edição.'),
  });

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const numericYear = Number(year);

    if (!Number.isInteger(numericYear) || numericYear < 2000) {
      notify.error('Informe um ano válido.');
      return;
    }

    createMutation.mutate({
      year: numericYear,
      semester: Number(semester) as 1 | 2,
      name: name.trim() || null,
    });
  }

  function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedEdition) return;

    updateMutation.mutate({
      id: selectedEdition.id,
      input: {
        name: name.trim() || null,
        ...(selectedEdition.status === 'SETUP'
          ? {
              min_members: Number(minMembers),
              max_members: Number(maxMembers),
            }
          : {}),
      },
    });
  }

  const editions = editionsQuery.data ?? [];

  return (
    <section aria-labelledby="editions-heading" style={{ display: 'grid', gap: '1.5rem' }}>
      <div>
        <h2 id="editions-heading" style={{ fontSize: '1.25rem', fontWeight: 600 }}>
          Gerenciamento de edições
        </h2>
        <p style={{ color: 'var(--color-text-muted, #5c6670)' }}>
          Crie, configure, publique e acompanhe as edições do Desafio X.
        </p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '1rem',
        }}
      >
        {[
          { label: 'Total', value: editions.length },
          { label: 'Em configuração', value: editions.filter((e) => e.status === 'SETUP').length },
          {
            label: 'Publicadas / andamento',
            value: editions.filter((e) => e.status === 'PUBLISHED' || e.status === 'IN_PROGRESS')
              .length,
          },
          { label: 'Encerradas', value: editions.filter((e) => e.status === 'CLOSED').length },
        ].map((item) => (
          <div
            key={item.label}
            style={{
              padding: '1rem',
              border: '1px solid var(--color-border, #ddd)',
              borderRadius: '0.75rem',
            }}
          >
            <p style={{ color: 'var(--color-text-muted, #5c6670)', fontSize: '0.875rem' }}>
              {item.label}
            </p>
            <strong style={{ fontSize: '1.75rem' }}>{item.value}</strong>
          </div>
        ))}
      </div>

      <form onSubmit={handleCreate} style={{ display: 'grid', gap: '0.75rem' }}>
        <h3 style={{ fontWeight: 600 }}>Criar nova edição</h3>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '0.75rem',
          }}
        >
          <label>
            Ano
            <Input type="number" value={year} onChange={(event) => setYear(event.target.value)} />
          </label>
          <label>
            Semestre
            <select
              value={semester}
              onChange={(event) => setSemester(event.target.value as '1' | '2')}
            >
              <option value="1">1º semestre</option>
              <option value="2">2º semestre</option>
            </select>
          </label>
          <label>
            Nome da edição
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Desafio X 2027/1"
            />
          </label>
        </div>
        <div>
          <Button type="submit" loading={createMutation.isPending}>
            Criar edição
          </Button>
        </div>
      </form>

      {editionsQuery.isPending ? (
        <Spinner label="Carregando edições..." />
      ) : editionsQuery.isError ? (
        <Alert tone="danger" title="Erro ao carregar edições">
          {getApiError(editionsQuery.error)?.message || 'Verifique sua conexão e suas permissões.'}
        </Alert>
      ) : editions.length === 0 ? (
        <EmptyState
          title="Nenhuma edição cadastrada"
          description="Crie a primeira edição para começar."
        />
      ) : (
        <Table>
          <TableHead>
            <TableRow>
              <TableHeader>Edição</TableHeader>
              <TableHeader>Status</TableHeader>
              <TableHeader>Equipe</TableHeader>
              <TableHeader>Ações</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {editions.map((edition) => (
              <TableRow key={edition.id}>
                <TableCell>
                  <strong>{edition.name || `Desafio X ${edition.year}/${edition.semester}`}</strong>
                  <p>
                    {edition.year} · {edition.semester}º semestre
                  </p>
                </TableCell>
                <TableCell>
                  <Badge tone={statusTone(edition.status)}>{statusLabels[edition.status]}</Badge>
                </TableCell>
                <TableCell>
                  {edition.min_members}–{edition.max_members} integrantes
                </TableCell>
                <TableCell>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {edition.status !== 'CLOSED' && (
                      <Button
                        type="button"
                        size="small"
                        variant="secondary"
                        onClick={() => {
                          setSelectedEdition(edition);
                          setName(edition.name ?? `Desafio X ${edition.year}/${edition.semester}`);
                          setMinMembers(String(edition.min_members));
                          setMaxMembers(String(edition.max_members));
                        }}
                      >
                        Editar
                      </Button>
                    )}
                    {edition.status === 'SETUP' && (
                      <Button
                        type="button"
                        size="small"
                        onClick={() => setSelectedEdition(edition)}
                      >
                        Publicar
                      </Button>
                    )}
                    {(edition.status === 'PUBLISHED' || edition.status === 'IN_PROGRESS') && (
                      <Button
                        type="button"
                        size="small"
                        variant="secondary"
                        onClick={() => {
                          setSelectedEdition(edition);
                          setCloseText('');
                        }}
                      >
                        Encerrar
                      </Button>
                    )}
                    {edition.notice_url && (
                      <a href={edition.notice_url} target="_blank" rel="noreferrer">
                        Ver edital
                      </a>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {selectedEdition && (
        <div
          style={{
            border: '1px solid var(--color-border, #ddd)',
            padding: '1rem',
            borderRadius: '0.75rem',
            display: 'grid',
            gap: '1rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <h3 style={{ fontWeight: 600 }}>
              {selectedEdition.name || `Edição ${selectedEdition.year}/${selectedEdition.semester}`}
            </h3>
            <Button type="button" variant="ghost" onClick={() => setSelectedEdition(null)}>
              Fechar
            </Button>
          </div>

          {selectedEdition.status === 'SETUP' && (
            <>
              <form onSubmit={handleUpdate} style={{ display: 'grid', gap: '0.75rem' }}>
                <label>
                  Nome
                  <Input value={name} onChange={(event) => setName(event.target.value)} />
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <label>
                    Mínimo de integrantes
                    <Input
                      type="number"
                      min="1"
                      value={minMembers}
                      onChange={(event) => setMinMembers(event.target.value)}
                    />
                  </label>
                  <label>
                    Máximo de integrantes
                    <Input
                      type="number"
                      min="1"
                      value={maxMembers}
                      onChange={(event) => setMaxMembers(event.target.value)}
                    />
                  </label>
                </div>
                <Button type="submit" loading={updateMutation.isPending}>
                  Salvar alterações
                </Button>
              </form>

              <div style={{ display: 'grid', gap: '0.5rem' }}>
                <label htmlFor="notice-file">Edital oficial (PDF)</label>
                <input
                  id="notice-file"
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(event) => setNoticeFile(event.target.files?.[0] ?? null)}
                />
                <Button
                  type="button"
                  disabled={!noticeFile || publishMutation.isPending}
                  loading={publishMutation.isPending}
                  onClick={() =>
                    publishMutation.mutate({ id: selectedEdition.id, file: noticeFile! })
                  }
                >
                  Publicar edital
                </Button>
              </div>
            </>
          )}

          {(selectedEdition.status === 'PUBLISHED' || selectedEdition.status === 'IN_PROGRESS') && (
            <div style={{ display: 'grid', gap: '0.75rem' }}>
              <Alert tone="warning" title="Encerramento irreversível">
                Para encerrar, digite exatamente ENCERRAR {selectedEdition.year}.
              </Alert>
              <Input
                value={closeText}
                onChange={(event) => setCloseText(event.target.value)}
                placeholder={`ENCERRAR ${selectedEdition.year}`}
              />
              <Button
                type="button"
                variant="danger"
                disabled={
                  closeText !== `ENCERRAR ${selectedEdition.year}` || closeMutation.isPending
                }
                loading={closeMutation.isPending}
                onClick={() => closeMutation.mutate(selectedEdition.id)}
              >
                Confirmar encerramento
              </Button>
            </div>
          )}

          {selectedEdition.status === 'CLOSED' && (
            <Alert tone="info" title="Edição encerrada">
              Esta edição está disponível somente para consulta.
            </Alert>
          )}
        </div>
      )}
    </section>
  );
}
