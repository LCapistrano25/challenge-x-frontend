import {
  StructuredContent,
  isStructuredItem,
  type DeliverableItem,
  type StageDeliverable,
} from '@/features/projects';
import { IconDownload, Spinner, notify } from '@/shared/ui';
import { downloadDeliverableFile } from '../api/deliveries.api';
import { formatFileSize, formatSentAt, shownVersion } from '../lib/evaluation';
import styles from './SubmittedMaterial.module.css';

interface SubmittedMaterialProps {
  /** Etapa em GET /api/projects/{project_id}/deliverables; `undefined` enquanto carrega. */
  stage: StageDeliverable | undefined;
  isLoading: boolean;
  isError: boolean;
}

async function download(item: DeliverableItem) {
  try {
    await downloadDeliverableFile(item.file_url!, item.file_name);
  } catch {
    notify.error('Não foi possível baixar o arquivo. Verifique sua sessão e tente novamente.');
  }
}

/** Material enviado (a versão exibida) e a observação da equipe. */
export function SubmittedMaterial({ stage, isLoading, isError }: SubmittedMaterialProps) {
  const version = shownVersion(stage);
  const label = (item: DeliverableItem) =>
    stage?.fields.find((f) => f.id === item.field_id)?.label ?? 'Item da entrega';

  return (
    <div className={styles.stack}>
      <section className={styles.panel} aria-labelledby="material-title">
        <h2 id="material-title">Material submetido</h2>
        {isLoading ? (
          <Spinner label="Carregando o material…" />
        ) : isError ? (
          <p role="alert" className={styles.muted}>
            Não foi possível carregar o material enviado. Recarregue a página para tentar de novo.
          </p>
        ) : !version ? (
          <p className={styles.muted}>A equipe ainda não enviou material nesta etapa.</p>
        ) : (
          <>
            <p className={styles.muted}>
              Versão {version.number}, enviada por {version.submitted_by.name} em{' '}
              {formatSentAt(version.submitted_at)}.
            </p>
            {version.items.map((item) =>
              isStructuredItem(item) ? (
                <StructuredContent
                  key={item.id}
                  item={item}
                  label={stage?.fields.find((f) => f.id === item.field_id)?.label}
                />
              ) : (
                <div key={item.id} className={styles.file}>
                  <p>{item.file_name ?? label(item)}</p>
                  <p className={`${styles.muted} ${styles.small}`}>
                    {label(item)}
                    {item.size_bytes != null && ` • ${formatFileSize(item.size_bytes)}`}
                  </p>
                  {item.type === 'FILE' && item.file_url && (
                    <button
                      type="button"
                      className={styles.download}
                      onClick={() => download(item)}
                    >
                      <IconDownload size={20} aria-hidden="true" />
                      <span>
                        Baixar arquivo<span className="sr-only">: {item.file_name}</span>
                      </span>
                    </button>
                  )}
                  {item.type === 'LINK' && item.link && (
                    <a
                      className={styles.download}
                      href={item.link}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Abrir link<span className="sr-only">: {label(item)} (abre em nova aba)</span>
                    </a>
                  )}
                </div>
              ),
            )}
          </>
        )}
      </section>
      {version && (
        <section className={styles.panel} aria-labelledby="message-title">
          <h2 id="message-title">Mensagem da equipe</h2>
          <p className={styles.message}>
            {version.notes ? `“${version.notes}”` : 'A equipe não enviou mensagem.'}
          </p>
        </section>
      )}
    </div>
  );
}
