import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { cn } from '@/shared/lib/cn';
import { Alert, Button, IconCheck, IconLock, IconSearch, Spinner, notify } from '@/shared/ui';
import { saveEditionSdgs, type Edition } from '../api/editions.api';
import {
  useChallenges,
  useEditionSdgs,
  useInvalidateEdition,
  useSdgCatalog,
} from '../hooks/useEditions';
import { describeSetupError } from '../lib/errors';
import { Section } from './Section';
import styles from './Admin.module.css';
import picker from './SdgPicker.module.css';

type Filter = 'all' | 'on' | 'off';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'on', label: 'Selecionadas' },
  { value: 'off', label: 'Não selecionadas' },
];

/** Sem acento e em minúsculas, para a busca ignorar maiúsculas e acentos. */
const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** ODS habilitadas na edição (GET/PUT /api/admin/editions/{id}/sdgs; catálogo em GET /api/sdgs). */
export function EditionSdgsSection({ edition }: { edition: Edition }) {
  const catalog = useSdgCatalog();
  const enabled = useEditionSdgs(edition.id);
  const challenges = useChallenges(edition.id);
  const invalidate = useInvalidateEdition();
  // null = sem alterações locais: a seleção vem do servidor.
  const [draft, setDraft] = useState<Set<number> | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const closed = edition.status === 'CLOSED';

  const save = useMutation({
    mutationFn: (ids: number[]) => saveEditionSdgs(edition.id, ids),
    onSuccess: () => {
      setDraft(null);
      notify.success('ODS da edição atualizadas.');
      void invalidate();
    },
    onError: (error) => notify.error(describeSetupError(error, 'Não foi possível salvar as ODS.')),
  });

  const saved = new Set((enabled.data ?? []).map((s) => s.id));
  const selected = draft ?? saved;
  // O backend recusa remover ODS usada por desafio (sdg_in_use): o cartão fica travado.
  const uses = new Map<number, number>();
  for (const challenge of challenges.data ?? []) {
    uses.set(challenge.sdg.id, (uses.get(challenge.sdg.id) ?? 0) + 1);
  }
  const isLocked = (id: number) => saved.has(id) && (uses.get(id) ?? 0) > 0;

  const added = [...selected].filter((id) => !saved.has(id)).length;
  const removed = [...saved].filter((id) => !selected.has(id)).length;
  const dirty = added + removed > 0;

  const term = normalize(query.trim());
  const visible = (catalog.data ?? []).filter((sdg) => {
    if (filter === 'on' && !selected.has(sdg.id)) return false;
    if (filter === 'off' && selected.has(sdg.id)) return false;
    return !term || normalize(`${sdg.number} ${sdg.title}`).includes(term);
  });

  function toggle(id: number) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setDraft(next);
  }

  const pending = catalog.isPending || enabled.isPending || challenges.isPending;
  const failed = catalog.isError || enabled.isError || challenges.isError;

  return (
    <Section
      title="ODS habilitadas"
      description="Escolha os Objetivos de Desenvolvimento Sustentável que os desafios desta edição podem usar."
      actions={
        catalog.data && (
          <span className={picker.count} aria-live="polite">
            {selected.size} de {catalog.data.length} selecionadas
          </span>
        )
      }
    >
      {pending ? (
        <div className={styles.center}>
          <Spinner label="Carregando ODS" />
        </div>
      ) : failed ? (
        <Alert tone="danger" title="Não foi possível carregar as ODS.">
          {describeSetupError(
            catalog.error ?? enabled.error ?? challenges.error,
            'Tente novamente.',
          )}
        </Alert>
      ) : (
        <>
          <div className={picker.tools}>
            <label className={picker.search}>
              <IconSearch size={16} />
              <input
                type="search"
                aria-label="Buscar ODS"
                placeholder="Buscar ODS por número ou nome"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <div className={picker.segment} role="group" aria-label="Filtrar ODS">
              {FILTERS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={filter === item.value}
                  className={cn(filter === item.value && picker.segmentOn)}
                  onClick={() => setFilter(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className={picker.link}
              disabled={closed}
              onClick={() => setDraft(new Set(catalog.data.map((sdg) => sdg.id)))}
            >
              Selecionar todas
            </button>
            <button
              type="button"
              className={picker.link}
              disabled={closed}
              onClick={() => setDraft(new Set([...selected].filter(isLocked)))}
            >
              Limpar
            </button>
          </div>

          <fieldset className={picker.grid} disabled={closed}>
            <legend className={picker.legend}>ODS da edição</legend>
            {visible.map((sdg) => {
              const on = selected.has(sdg.id);
              const count = uses.get(sdg.id) ?? 0;
              const locked = isLocked(sdg.id);
              return (
                <label key={sdg.id} className={cn(picker.tile, on && picker.tileOn)}>
                  <input
                    type="checkbox"
                    className={picker.input}
                    aria-label={`ODS ${sdg.number} — ${sdg.title}`}
                    checked={on}
                    disabled={locked}
                    onChange={() => toggle(sdg.id)}
                  />
                  <span className={picker.number}>{sdg.number}</span>
                  <span className={picker.title}>{sdg.title}</span>
                  <span className={picker.use}>
                    {count
                      ? `Usada em ${plural(count, 'desafio', 'desafios')}${locked ? ' · não pode ser removida' : ''}`
                      : 'Sem desafios'}
                  </span>
                  <span className={picker.ring} aria-hidden="true">
                    {locked ? <IconLock size={12} /> : on && <IconCheck size={12} />}
                  </span>
                </label>
              );
            })}
            {visible.length === 0 && (
              <p className={picker.empty}>Nenhuma ODS encontrada para essa busca.</p>
            )}
          </fieldset>

          <div className={picker.bar}>
            <div>
              <strong>{dirty ? 'Alterações não salvas' : 'Tudo salvo'}</strong>{' '}
              <span className={styles.muted}>
                {dirty
                  ? `${plural(added, 'nova', 'novas')}, ${plural(removed, 'removida', 'removidas')}`
                  : 'Nenhuma mudança pendente.'}
              </span>
            </div>
            <div className={picker.actions}>
              <Button variant="secondary" disabled={!dirty} onClick={() => setDraft(null)}>
                Cancelar
              </Button>
              <Button
                onClick={() => save.mutate([...selected].sort((a, b) => a - b))}
                loading={save.isPending}
                disabled={closed || !dirty}
              >
                Salvar ODS
              </Button>
            </div>
          </div>
        </>
      )}
    </Section>
  );
}
