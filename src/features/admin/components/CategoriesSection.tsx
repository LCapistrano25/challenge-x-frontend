import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { getApiError, getFieldErrors } from '@/shared/lib/api-error';
import {
  Badge,
  Button,
  ConfirmDialog,
  IconArchive,
  Modal,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TextField,
  Textarea,
  notify,
} from '@/shared/ui';
import {
  createCategory,
  deleteCategory,
  updateCategory,
  type Category,
  type Edition,
} from '../api/editions.api';
import { useCategories, useInvalidateEdition } from '../hooks/useEditions';
import { describeSetupError } from '../lib/errors';
import { QueryState, Section } from './Section';
import styles from './Admin.module.css';

/** Categorias da edição (RF49): cadastro, edição, ativação e exclusão das que não têm uso. */
export function CategoriesSection({ edition }: { edition: Edition }) {
  const query = useCategories(edition.id);
  const invalidate = useInvalidateEdition();
  const locked = edition.status === 'CLOSED';
  // undefined = fechado; null = nova categoria.
  const [editing, setEditing] = useState<Category | null | undefined>(undefined);
  const [removing, setRemoving] = useState<Category | null>(null);

  const toggle = useMutation({
    mutationFn: (c: Category) => updateCategory(c.id, { active: !c.active }),
    onSuccess: (c) => {
      notify.success(c.active ? 'Categoria ativada.' : 'Categoria desativada.');
      void invalidate();
    },
    onError: (error) => notify.error(describeSetupError(error, 'Não foi possível atualizar.')),
  });

  const remove = useMutation({
    mutationFn: (c: Category) => deleteCategory(c.id),
    onSuccess: () => {
      setRemoving(null);
      notify.success('Categoria excluída.');
      void invalidate();
    },
    onError: (error) => {
      setRemoving(null);
      notify.error(describeSetupError(error, 'Não foi possível excluir a categoria.'));
    },
  });

  return (
    <Section
      title="Categorias"
      description="Categorias em que as equipes inscrevem seus projetos."
      actions={
        <Button onClick={() => setEditing(null)} disabled={locked}>
          Nova categoria
        </Button>
      }
    >
      <QueryState
        query={query}
        loadingLabel="Carregando categorias"
        errorTitle="Não foi possível carregar as categorias."
        isEmpty={(d) => d.length === 0}
        emptyTitle="Nenhuma categoria cadastrada"
        emptyIcon={<IconArchive size={26} />}
        emptyDescription="As equipes escolhem uma categoria ao inscrever o projeto. Cadastre ao menos uma para poder publicar o edital."
        emptyNote={
          edition.status === 'SETUP' && <Badge tone="warning">Obrigatória para publicar</Badge>
        }
        emptyAction={
          <Button onClick={() => setEditing(null)} disabled={locked}>
            Cadastrar primeira categoria
          </Button>
        }
      >
        {(categories) => (
          <div className={styles.tableWrap}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>Nome</TableHeader>
                  <TableHeader>Descrição</TableHeader>
                  <TableHeader>Status</TableHeader>
                  <TableHeader>Ações</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {categories.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>{c.name}</TableCell>
                    <TableCell>{c.description || '—'}</TableCell>
                    <TableCell>
                      <Badge tone={c.active ? 'success' : 'neutral'}>
                        {c.active ? 'Ativa' : 'Inativa'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className={styles.actions}>
                        <Button
                          size="small"
                          variant="secondary"
                          disabled={locked}
                          onClick={() => setEditing(c)}
                          aria-label={`Editar ${c.name}`}
                        >
                          Editar
                        </Button>
                        <Button
                          size="small"
                          variant="secondary"
                          disabled={locked || toggle.isPending}
                          onClick={() => toggle.mutate(c)}
                          aria-label={`${c.active ? 'Desativar' : 'Ativar'} ${c.name}`}
                        >
                          {c.active ? 'Desativar' : 'Ativar'}
                        </Button>
                        <Button
                          size="small"
                          variant="danger"
                          disabled={locked}
                          onClick={() => setRemoving(c)}
                          aria-label={`Excluir ${c.name}`}
                        >
                          Excluir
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

      {editing !== undefined && (
        <CategoryDialog
          editionId={edition.id}
          category={editing}
          onClose={() => setEditing(undefined)}
        />
      )}

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="Excluir categoria?"
        description={`A categoria "${removing?.name ?? ''}" será excluída. Categorias já usadas por projetos só podem ser desativadas.`}
        confirmLabel="Excluir"
        tone="danger"
        loading={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing)}
      />
    </Section>
  );
}

function CategoryDialog({
  editionId,
  category,
  onClose,
}: {
  editionId: number;
  category: Category | null;
  onClose: () => void;
}) {
  const invalidate = useInvalidateEdition();
  const [name, setName] = useState(category?.name ?? '');
  const [description, setDescription] = useState(category?.description ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = useMutation({
    mutationFn: () => {
      const input = { name: name.trim(), description: description.trim() || null };
      return category ? updateCategory(category.id, input) : createCategory(editionId, input);
    },
    onSuccess: () => {
      notify.success(category ? 'Categoria atualizada.' : 'Categoria cadastrada.');
      void invalidate();
      onClose();
    },
    onError: (error) => {
      if (getApiError(error)?.code === 'category_name_taken') {
        setErrors({ name: 'Já existe categoria com este nome na edição.' });
        return;
      }
      const fields = getFieldErrors(error);
      if (Object.keys(fields).length) setErrors(fields);
      else notify.error(describeSetupError(error, 'Não foi possível salvar a categoria.'));
    },
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setErrors({ name: 'Informe o nome da categoria.' });
      return;
    }
    setErrors({});
    save.mutate();
  }

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={category ? 'Editar categoria' : 'Nova categoria'}
    >
      <form className={styles.stack} onSubmit={handleSubmit} noValidate>
        <TextField
          label="Nome *"
          value={name}
          maxLength={150}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />
        <Textarea
          label="Descrição"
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
