import { courseGlyph } from './courseGlyph';
import styles from './CourseLabel.module.css';

/**
 * Nome do curso com o ícone dele ao lado. O ícone é só identificação visual: decorativo
 * (o nome escrito já é o nome acessível), sem interação e sem nada configurável.
 */
export function CourseLabel({ name, className }: { name: string; className?: string }) {
  const glyph = courseGlyph(name);
  return (
    <span className={className ? `${styles.label} ${className}` : styles.label}>
      <svg
        className={styles.icon}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        data-course-icon={glyph.kind === 'icon' ? glyph.id : 'monogram'}
      >
        {glyph.kind === 'icon' ? (
          glyph.drawing
        ) : (
          <>
            <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
            <text
              className={styles.monogram}
              x="12"
              y="12.5"
              textAnchor="middle"
              dominantBaseline="middle"
              fill="currentColor"
              stroke="none"
            >
              {glyph.text}
            </text>
          </>
        )}
      </svg>
      <span>{name}</span>
    </span>
  );
}
