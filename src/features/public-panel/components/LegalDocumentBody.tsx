import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui';
import type { LegalBlock, LegalDocument } from '../types';
import styles from './LegalDocumentBody.module.css';

// Com o grupo de captura, o split deixa as URLs nas posições ímpares.
const URL_PATTERN = /(https?:\/\/\S*[^\s.,;:)])/;

function withLinks(text: string) {
  return text.split(URL_PATTERN).map((part, index) =>
    index % 2 ? (
      <a key={index} href={part} className={styles.link}>
        {part}
      </a>
    ) : (
      part
    ),
  );
}

function Block({ block, caption }: { block: LegalBlock; caption: string }) {
  if (typeof block === 'string') return <p>{withLinks(block)}</p>;
  if ('list' in block) {
    return (
      <ul>
        {block.list.map((item, index) => (
          <li key={index}>
            {typeof item === 'string' ? (
              withLinks(item)
            ) : (
              <>
                <strong>{item.lead}</strong> {withLinks(item.text)}
              </>
            )}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <Table caption={caption} className={block.table.head.length === 2 ? styles.fit : undefined}>
      <TableHead>
        <TableRow>
          {block.table.head.map((cell, index) => (
            <TableHeader key={index}>{cell}</TableHeader>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {block.table.rows.map((row, rowIndex) => (
          <TableRow key={rowIndex}>
            {row.map((cell, index) => (
              <TableCell key={index} className={styles.cell}>
                {withLinks(cell)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Corpo de um documento legal: linha de versão e seções (h2) com parágrafos, listas e tabelas. */
export function LegalDocumentBody({ document }: { document: LegalDocument }) {
  return (
    <article className={styles.document}>
      <p className={styles.meta}>{document.meta}</p>
      {document.sections.map((section) => (
        <section key={section.title} className={styles.section}>
          <h2>{section.title}</h2>
          {section.blocks.map((block, index) => (
            <Block key={index} block={block} caption={section.title} />
          ))}
        </section>
      ))}
    </article>
  );
}
