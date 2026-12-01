import { Input } from '@/shared/ui';
import { criterionKey, formatScore } from '../lib/evaluation';
import type { EvaluationCriterion } from '../types';
import styles from './EvaluationRubric.module.css';

interface EvaluationRubricProps {
  criteria: EvaluationCriterion[];
  /** Texto digitado em cada nota (chave = `criterionKey`). */
  values: Record<string, string>;
  errors: Record<string, string>;
  readOnly: boolean;
  onChange: (criterionId: string, value: string) => void;
}

/** Rubrica da etapa: critério, nota máxima e campo de nota (somente leitura depois de publicada). */
export function EvaluationRubric({
  criteria,
  values,
  errors,
  readOnly,
  onChange,
}: EvaluationRubricProps) {
  return (
    <div className={styles.box}>
      <table className={styles.table}>
        <caption className="sr-only">Critérios de avaliação da etapa</caption>
        <thead>
          <tr>
            <th scope="col">Critério</th>
            <th scope="col" className={styles.max}>
              Máximo
            </th>
            <th scope="col" className={styles.score}>
              Nota
            </th>
          </tr>
        </thead>
        <tbody>
          {criteria.map((criterion) => {
            const key = criterionKey(criterion);
            return (
              <tr key={key}>
                <td>
                  <span className={styles.name}>{criterion.criterion.name}</span>
                  {criterion.criterion.rubric && (
                    <span className={styles.description}>{criterion.criterion.rubric}</span>
                  )}
                </td>
                <td>{formatScore(Number(criterion.max_score))}</td>
                <td>
                  <Input
                    className={styles.input}
                    inputMode="decimal"
                    autoComplete="off"
                    aria-label={`Nota: ${criterion.criterion.name}`}
                    value={values[key] ?? ''}
                    readOnly={readOnly}
                    invalid={Boolean(errors[key])}
                    onChange={(event) => onChange(key, event.target.value)}
                  />
                  {errors[key] && (
                    <p role="alert" className={styles.error}>
                      {errors[key]}
                    </p>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
