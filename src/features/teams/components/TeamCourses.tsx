import { joinCourseNames } from '../lib/team-formation';
import type { TeamListing } from '../types';
import styles from './FindTeam.module.css';

/** "Cursos na equipe" e, só quando há, "Procurando" (cursos que a equipe quer). */
export function TeamCourses({ team }: { team: Pick<TeamListing, 'courses' | 'wanted_courses'> }) {
  const lines = [
    ['Cursos na equipe', team.courses],
    ['Procurando', team.wanted_courses],
  ] as const;
  return (
    <dl className={styles.courseLines}>
      {lines
        .filter(([, courses]) => courses.length > 0)
        .map(([label, courses]) => (
          <div key={label} className={styles.courseLine}>
            <dt>{label}</dt>
            <dd>{joinCourseNames(courses)}</dd>
          </div>
        ))}
    </dl>
  );
}
