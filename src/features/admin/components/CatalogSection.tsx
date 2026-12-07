import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import {
  Badge,
  Button,
  ConfirmDialog,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  notify,
} from '@/shared/ui';
import { describeSetupError } from '../lib/errors';
import { QueryState, Section } from './Section';
import styles from './Admin.module.css';

export interface CatalogItem {
  id: number;
  active: boolean;
}

interface CatalogSectionProps<T extends CatalogItem> {
  title: string;
  description: string;
  newLabel: string;
  emptyTitle?: string;
  queryKey: readonly string[];
  fetchItems: () => Promise<T[]>;
  setActive: (item: T, active: boolean) => Promise<unknown>;
  remove: (item: T) => Promise<void>;
  /** Nome curto do registro, usado nos rótulos das ações ("Excluir <nome>"). */
  nameOf: (item: T) => string;
  columns: { header: string; cell: (item: T) => ReactNode }[];
  dialog: (item: T | null, onClose: () => void) => ReactNode;
}

/** Catálogo com cadastro, edição, ativação e exclusão (cursos e ODS). */
export function CatalogSection<T extends CatalogItem>({
  title,
  description,
  newLabel,
  emptyTitle,
  queryKey,
  fetchItems,
  setActive,
  remove,
  nameOf,
  columns,
  dialog,
}: CatalogSectionProps<T>) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey, queryFn: fetchItems });
  // undefined = fechado; null = novo registro.
  const [editing, setEditing] = useState<T | null | undefined>(undefined);
  const [removing, setRemoving] = useState<T | null>(null);
  // Cursos e ODS alimentam listas em várias telas: tudo é buscado de novo.
  const refresh = () => queryClient.invalidateQueries();

  const toggle = useMutation({
    mutationFn: (item: T) => setActive(item, !item.active),
    onSuccess: () => void refresh(),
    onError: (error) => notify.error(describeSetupError(error, 'Não foi possível atualizar.')),
  });
  const removal = useMutation({
    mutationFn: remove,
    onSuccess: () => void refresh(),
    onSettled: () => setRemoving(null),
  });

  return (
    <Section
      title={title}
      description={description}
      actions={<Button onClick={() => setEditing(null)}>{newLabel}</Button>}
    >
      {removal.isError && (
        <p role="alert">{describeSetupError(removal.error, 'Não foi possível excluir.')}</p>
      )}
      <QueryState
        query={query}
        loadingLabel="Carregando o catálogo"
        errorTitle="Não foi possível carregar o catálogo."
        isEmpty={(items) => items.length === 0}
        emptyTitle={emptyTitle}
      >
        {(items) => (
          <div className={styles.tableWrap}>
            <Table>
              <TableHead>
                <TableRow>
                  {columns.map((column) => (
                    <TableHeader key={column.header}>{column.header}</TableHeader>
                  ))}
                  <TableHeader>Status</TableHeader>
                  <TableHeader>Ações</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    {columns.map((column) => (
                      <TableCell key={column.header}>{column.cell(item)}</TableCell>
                    ))}
                    <TableCell>
                      <Badge tone={item.active ? 'success' : 'neutral'}>
                        {item.active ? 'Ativo' : 'Inativo'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className={styles.actions}>
                        <Button
                          size="small"
                          variant="secondary"
                          onClick={() => setEditing(item)}
                          aria-label={`Editar ${nameOf(item)}`}
                        >
                          Editar
                        </Button>
                        <Button
                          size="small"
                          variant="secondary"
                          disabled={toggle.isPending}
                          onClick={() => toggle.mutate(item)}
                          aria-label={`${item.active ? 'Desativar' : 'Ativar'} ${nameOf(item)}`}
                        >
                          {item.active ? 'Desativar' : 'Ativar'}
                        </Button>
                        <Button
                          size="small"
                          variant="danger"
                          onClick={() => {
                            removal.reset();
                            setRemoving(item);
                          }}
                          aria-label={`Excluir ${nameOf(item)}`}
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
      {editing !== undefined && dialog(editing, () => setEditing(undefined))}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="Excluir registro?"
        description={`${removing ? nameOf(removing) : ''} será excluído. Registros em uso só podem ser desativados.`}
        confirmLabel="Excluir"
        tone="danger"
        loading={removal.isPending}
        onConfirm={() => removing && removal.mutate(removing)}
      />
    </Section>
  );
}
