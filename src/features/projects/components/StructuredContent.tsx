import { useId } from 'react';
import { CANVAS_BLOCKS, LEGACY_CANVAS_BLOCKS, isLegacyCanvas } from '../lib/canvas';
import { isStructuredItem } from '../lib/deliverables';
import type { DeliverableItem, SwotContent } from '../types';
import styles from './StructuredContent.module.css';

const EMPTY = 'Não preenchido.';

const SWOT_QUADRANTS: [keyof SwotContent, string][] = [
  ['strengths', 'Forças'],
  ['weaknesses', 'Fraquezas'],
  ['opportunities', 'Oportunidades'],
  ['threats', 'Ameaças'],
];

/** Canvas (6 blocos, ou 9 nas entregas antigas), SWOT (4 quadrantes) ou texto enviado numa entrega. */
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
  const legacy = canvas && isLegacyCanvas(item.content);

  return (
    <section className={styles.wrapper} aria-labelledby={titleId}>
      <h3 id={titleId} className={styles.title}>
        {label || (canvas ? 'Business Model Canvas' : 'Análise SWOT')}
      </h3>
      {canvas ? (
        <ul className={`${styles.canvas} ${legacy ? styles.legacy : styles.six}`}>
          {(legacy ? LEGACY_CANVAS_BLOCKS : CANVAS_BLOCKS).map(({ key, label: title }) => {
            const text = (item.content as unknown as Record<string, string>)[key]?.trim();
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
