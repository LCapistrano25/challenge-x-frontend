import { Avatar, CourseLabel } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';
import { describeVacancies, formatDayMonth } from '../lib/team-formation';
import type { JoinRequest, TeamListing } from '../types';
import { JoinTeamButton } from './JoinTeamButton';
import { ProjectPreviewDialog } from './ProjectPreviewDialog';
import { TeamCourses } from './TeamCourses';
import styles from './FindTeam.module.css';

export interface AvailableTeamCardProps {
  team: TeamListing;
  pendingRequest?: JoinRequest;
  blocked?: boolean;
}

/** Figma: "Equipe disponível" (551:11944) — nome, vagas, apresentação, liderança e ação. */
export function AvailableTeamCard({ team, pendingRequest, blocked }: AvailableTeamCardProps) {
  const full = team.available_slots <= 0;
  const leaderName = team.leader?.name ?? `Equipe ${team.code}`;
  const details = [
    pendingRequest
      ? `Aguardando aprovação desde ${formatDayMonth(pendingRequest.created_at)}.`
      : null,
  ].filter(Boolean);

  return (
    <li className={styles.team} aria-label={team.name}>
      <div className={styles.teamHeader}>
        <h3 className={styles.teamName}>{team.name}</h3>
        <span className={cn(styles.vacancies, full && styles.vacanciesFull)}>
          {describeVacancies(team)}
        </span>
      </div>

      <div className={styles.teamProfile}>
        <div className={styles.person}>
          <Avatar name={leaderName} tone="blue" />
          <div className={styles.personText}>
            <span className={styles.personName}>{leaderName}</span>
            <span className={styles.personMeta}>
              Liderança
              {team.leader && (
                <>
                  {' · '}
                  <CourseLabel name={team.leader.course.name} />
                </>
              )}
            </span>
          </div>
        </div>
        <JoinTeamButton team={team} pendingRequest={pendingRequest} blocked={blocked} />
      </div>

      <TeamCourses team={team} />
      <ProjectPreviewDialog teamName={team.name} project={team.project} />

      {details.length > 0 && <p className={styles.caption}>{details.join(' · ')}</p>}
    </li>
  );
}
