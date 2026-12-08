import { Link } from 'react-router-dom';
import { Avatar, type AvatarTone, CourseLabel } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';
import type { TeamMember } from '../types';
import styles from './TeamHome.module.css';

/** Cores dos integrantes na ordem do Figma (Situação da equipe). */
const MEMBER_TONES: AvatarTone[] = ['pink', 'blue', 'orange', 'green'];

export interface TeamMembersCardProps {
  /** Team.members do contrato (somente vínculos ativos). */
  members: TeamMember[];
  /** Vagas, pendências e prazo em uma linha. */
  summary?: string;
  className?: string;
}

/** "Situação da equipe": integrantes com curso, destacando o líder. */
export function TeamMembersCard({ members, summary, className }: TeamMembersCardProps) {
  const ordered = [...members].sort(
    (a, b) => Number(b.role === 'LEADER') - Number(a.role === 'LEADER'),
  );

  return (
    <section className={cn(styles.card, styles.members, className)} aria-labelledby="team-members">
      <div className={styles.membersHead}>
        <h2 id="team-members" className={styles.title}>
          Situação da equipe
        </h2>
        <Link to="/academico/equipe" className={styles.manage}>
          Gerenciar equipe
        </Link>
      </div>
      {summary && <p className={styles.summary}>{summary}</p>}
      <ul className={styles.memberList}>
        {ordered.map((member, index) => (
          <li key={member.id} className={styles.member}>
            <Avatar
              name={member.student.name}
              size="sm"
              tone={MEMBER_TONES[index % MEMBER_TONES.length]}
            />
            <span className={styles.personText}>
              <span className={styles.personName}>{member.student.name}</span>
              <span className={styles.personMeta}>
                <CourseLabel name={member.student.course.name} />
              </span>
              {member.role === 'LEADER' && <span className={styles.personMeta}>Líder</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
