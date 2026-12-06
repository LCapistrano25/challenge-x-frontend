import { useId } from 'react';
import { isStructuredItem } from '../lib/deliverables';
import type { CanvasContent, DeliverableItem, SwotContent } from '../types';
import styles from './StructuredContent.module.css';

const EMPTY = 'Não preenchido.';

/** Na ordem de leitura do celular; no computador a grade reposiciona cada bloco. */
const CANVAS_BLOCKS: [keyof CanvasContent, string][] = [
  ['customer_segments', 'Segmentos de clientes'],
  ['value_propositions', 'Proposta de valor'],
  ['channels', 'Canais'],
  ['customer_relationships', 'Relacionamento'],
  ['revenue_streams', 'Fontes de receita'],
  ['key_resources', 'Recursos-chave'],
  ['key_activities', 'Atividades-chave'],
  ['key_partnerships', 'Parcerias-chave'],
  ['cost_structure', 'Estrutura de custos'],
];

const SWOT_QUADRANTS: [keyof SwotContent, string][] = [
  ['strengths', 'Forças'],
  ['weaknesses', 'Fraquezas'],
  ['opportunities', 'Oportunidades'],
  ['threats', 'Ameaças'],
];

/** Canvas (quadro de 9 blocos), SWOT (4 quadrantes) ou texto enviado numa entrega. */
export function StructuredContent({ item, label }: { item: DeliverableItem; label?: string }) {
  const titleId = useId();
  if (!isStructuredItem(item)) return null;
  if (item.type === 'TEXT') {
    return (
      <section className={styles.wrapper} aria-labelledby={titleId}>
        <h3 id={titleId} className={styles.title}>
          {label || 'Texto'}
        </h3>
        <p className={styles.text} style={{ whiteSpace: 'pre-wrap' }}>
          {item.text}
        </p>
      </section>
    );
  }
  const canvas = item.type === 'CANVAS';

  return (
    <section className={styles.wrapper} aria-labelledby={titleId}>
      <h3 id={titleId} className={styles.title}>
        {label || (canvas ? 'Business Model Canvas' : 'Análise SWOT')}
      </h3>
      {canvas ? (
        <ul className={styles.canvas}>
          {CANVAS_BLOCKS.map(([key, title]) => {
            const text = (item.content as CanvasContent)[key]?.trim();
            return (
              <li key={key} className={`${styles.block} ${styles[key]}`}>
                <h4 className={styles.blockTitle}>{title}</h4>
                <p className={text ? styles.text : styles.empty}>{text || EMPTY}</p>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className={styles.swot}>
          {SWOT_QUADRANTS.map(([key, title]) => {
            const entries = (item.content as SwotContent)[key] ?? [];
            return (
              <div key={key} className={`${styles.quadrant} ${styles[key]}`}>
                <h4 className={styles.quadrantTitle}>{title}</h4>
                {entries.length === 0 ? (
                  <p className={styles.empty}>{EMPTY}</p>
                ) : (
                  <ul>
                    {entries.map((entry, index) => (
                      <li key={`${index}-${entry}`}>{entry}</li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
