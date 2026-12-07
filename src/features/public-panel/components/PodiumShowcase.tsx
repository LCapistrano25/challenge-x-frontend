import type { CSSProperties, PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import type { PublicProjectMember, Winner } from '../types';
import styles from './PodiumShowcase.module.css';
import { CourseLabel } from '@/shared/ui';

const RUNNER_LABEL: Record<2 | 3, string> = {
  2: '2º lugar',
  3: '3º lugar',
};

/** Iniciais de um integrante (até 2 letras) para o avatar da equipe. */
function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}

/** Troféu do 1º lugar. */
function Trophy({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" />
      <path d="M7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3" />
    </svg>
  );
}

/** Luz que acompanha o cursor dentro do card. */
function trackPointer(event: PointerEvent<HTMLElement>) {
  const box = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty('--mx', `${event.clientX - box.left}px`);
  event.currentTarget.style.setProperty('--my', `${event.clientY - box.top}px`);
}

function TeamAvatars({ members, max = 4 }: { members: PublicProjectMember[]; max?: number }) {
  if (members.length === 0) return null;
  const shown = members.slice(0, max);
  const extra = members.length - shown.length;
  return (
    <ul className={styles.avatars} aria-hidden="true">
      {shown.map((member, index) => (
        <li key={`${member.name}-${index}`} className={styles.avatar}>
          {initials(member.name)}
        </li>
      ))}
      {extra > 0 && <li className={`${styles.avatar} ${styles.avatarMore}`}>+{extra}</li>}
    </ul>
  );
}

/**
 * Card do 1º lugar (RF35/RF46): painel escuro na linguagem do hero, com acabamento dourado,
 * troféu, equipe em destaque e o grande numeral "1º". É o protagonista do pódio.
 */
export function ChampionCard({ winner }: { winner: Winner }) {
  const { project } = winner;
  const titleId = `champion-${project.id}`;
  const total = project.members.length;
  const names = project.members.map((member) => member.name);
  const teamLine =
    names.length > 0
      ? names.slice(0, 3).join(', ') + (names.length > 3 ? ` e mais ${names.length - 3}` : '')
      : null;
  const tone = { '--sdg': `var(--color-ods${project.sdg.number})` } as CSSProperties;

  return (
    <article
      className={styles.champion}
      style={tone}
      onPointerMove={trackPointer}
      aria-labelledby={titleId}
    >
      <div className={styles.championMain}>
        <div className={styles.championEyebrow}>
          <span className={styles.laurel} aria-hidden="true">
            <Trophy />
          </span>
          <span className={styles.eyebrowText}>Grande Vencedor</span>
          <span className={styles.odsChip}>
            ODS {project.sdg.number} · {project.sdg.title}
          </span>
        </div>

        <h3 id={titleId} className={styles.championTitle}>
          {project.title}
        </h3>
        {project.summary && <p className={styles.championSummary}>{project.summary}</p>}

        {teamLine && (
          <div className={styles.championTeam}>
            <TeamAvatars members={project.members} />
            <div className={styles.teamText}>
              <span className={styles.teamLabel}>
                {total} {total === 1 ? 'integrante' : 'integrantes'}
              </span>
              <span className={styles.teamNames}>{teamLine}</span>
            </div>
          </div>
        )}

        <div className={styles.championMeta}>
          <span className={styles.metaTag}>
            <CourseLabel name={project.course.name} />
          </span>
          {project.category && <span className={styles.metaTag}>{project.category.name}</span>}
        </div>

        <Link
          to={`/projetos/${project.id}?from=/acervo`}
          className={styles.championCta}
          aria-label={`Ver projeto ${project.title}`}
        >
          Ver projeto <span aria-hidden="true">→</span>
        </Link>
      </div>

      <div className={styles.championAside} aria-hidden="true">
        <Trophy size={40} />
        <span className={styles.asideRank}>1º</span>
        <span className={styles.asideLabel}>lugar</span>
      </div>
    </article>
  );
}

/**
 * Card de 2º/3º lugar: numeral gigante como elemento gráfico e medalha (prata/bronze),
 * mantendo hierarquia clara abaixo do campeão sem ocultar os demais ganhadores.
 */
export function RunnerUpCard({ winner }: { winner: Winner }) {
  const { project, award } = winner;
  const rank = award as 2 | 3;
  const titleId = `runner-${project.id}`;
  const total = project.members.length;
  const tone = { '--sdg': `var(--color-ods${project.sdg.number})` } as CSSProperties;

  return (
    <article
      className={styles.runner}
      data-rank={rank}
      style={tone}
      onPointerMove={trackPointer}
      aria-labelledby={titleId}
    >
      <span className={styles.runnerNumeral} aria-hidden="true">
        {rank}
      </span>
      <div className={styles.runnerBody}>
        <div className={styles.runnerHead}>
          <span className={styles.medal} aria-hidden="true">
            {rank}º
          </span>
          <span className={styles.runnerRankLabel}>{RUNNER_LABEL[rank]}</span>
        </div>
        <p className={styles.runnerMeta}>
          ODS {project.sdg.number} · {project.sdg.title}
        </p>
        <h3 id={titleId} className={styles.runnerTitle}>
          {project.title}
        </h3>
        <div className={styles.runnerTeam}>
          <div className={styles.runnerTeamPeople}>
            <TeamAvatars members={project.members} max={3} />
            <span className={styles.runnerTeamText}>
              {total} {total === 1 ? 'integrante' : 'integrantes'}
            </span>
          </div>
          <span className={styles.runnerCourse}>
            <CourseLabel name={project.course.name} />
          </span>
        </div>
        <Link
          to={`/projetos/${project.id}?from=/acervo`}
          className={styles.runnerCta}
          aria-label={`Ver projeto ${project.title}`}
        >
          Ver projeto <span aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
  );
}
