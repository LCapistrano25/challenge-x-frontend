import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import type { PhaseStatus, StageSchedule } from '@/shared/types/api';
import { StageVideos } from '@/shared/ui';
import { reveal } from '../motion';
import styles from '../Landing.module.css';

gsap.registerPlugin(useGSAP);

const STATUS_LABEL: Record<PhaseStatus, string> = {
  OPEN: 'Em andamento',
  FINISHED: 'Concluída',
  UPCOMING: 'Em breve',
};

const dateFormat = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' });
const formatDate = (iso: string) => dateFormat.format(new Date(iso)).replace('.', '');

interface HowItWorksProps {
  stages: StageSchedule[];
  loading: boolean;
  failed: boolean;
  noEdition: boolean;
  onRetry: () => void;
}

export function HowItWorksSection({
  stages,
  loading,
  failed,
  noEdition,
  onRetry,
}: HowItWorksProps) {
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLOListElement>(null);
  const ordered = [...stages].sort((a, b) => a.order - b.order);

  // Celular/tablet: o carrossel já abre na etapa em andamento.
  useEffect(() => {
    const list = track.current;
    const current = list?.querySelector<HTMLElement>('[data-status="OPEN"]');
    if (!list || !current || list.scrollWidth <= list.clientWidth) return;
    list.scrollLeft = current.offsetLeft - list.offsetLeft - 16;
  }, [ordered.length]);

  // Desktop: a seção fica presa e as etapas deslizam na horizontal conforme a rolagem.
  useGSAP(
    () => {
      if (typeof window.matchMedia !== 'function' || ordered.length === 0) return;
      // Registrado aqui (e não no import): o ScrollTrigger exige matchMedia, ausente no jsdom.
      gsap.registerPlugin(ScrollTrigger);
      const mm = gsap.matchMedia();
      mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
        const list = track.current;
        if (!list) return;
        const distance = () => Math.max(0, list.scrollWidth - list.clientWidth);
        gsap.to(list, {
          x: () => -distance(),
          ease: 'none',
          scrollTrigger: {
            trigger: section.current,
            start: 'top top',
            end: () => `+=${distance() + window.innerHeight * 0.4}`,
            pin: true,
            scrub: 0.6,
            invalidateOnRefresh: true,
          },
        });
        gsap.fromTo(
          `.${styles.stageProgress}`,
          { scaleX: 0 },
          {
            scaleX: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: section.current,
              start: 'top top',
              end: () => `+=${distance() + window.innerHeight * 0.4}`,
              scrub: 0.6,
            },
          },
        );
      });
      return () => mm.revert();
    },
    { scope: section, dependencies: [ordered.length] },
  );

  return (
    <section id="como-funciona" ref={section} className={styles.how} aria-labelledby="how-title">
      <div className={styles.container}>
        <div className={styles.howHead}>
          <motion.p className={styles.eyebrow} {...reveal()}>
            Como funciona
          </motion.p>
          <motion.h2 id="how-title" className={styles.sectionTitle} {...reveal(0.1)}>
            Da ideia à apresentação final, em etapas.
          </motion.h2>
          <motion.p className={styles.sectionLead} {...reveal(0.2)}>
            O líder da equipe inscreve o projeto e publica cada entrega no ambiente virtual. Os três
            melhores trabalhos de cada curso chegam à apresentação final, para a comunidade
            acadêmica e parceiros externos.
          </motion.p>
        </div>
      </div>

      {loading && <p className={styles.stageNotice}>Carregando o cronograma…</p>}

      {!loading && failed && (
        <div className={styles.stageNotice}>
          <p>Não foi possível carregar o cronograma.</p>
          <button type="button" className={styles.btnGhostDark} onClick={onRetry}>
            Tentar novamente
          </button>
        </div>
      )}

      {!loading && noEdition && (
        <div className={styles.stageNotice}>
          <p>
            <strong>Nenhuma edição aberta no momento</strong>
          </p>
          <p>As edições encerradas, com os vencedores, ficam no acervo.</p>
          <Link to="/acervo" className={styles.btnGhostDark}>
            Ver acervo
          </Link>
        </div>
      )}

      {ordered.length > 0 && (
        <div className={styles.stageViewport}>
          <div className={styles.stageRail} aria-hidden="true">
            <span className={styles.stageProgress} />
          </div>
          <ol ref={track} className={styles.stageTrack} aria-label="Etapas da edição">
            {ordered.map((stage, index) => (
              <li key={stage.id} className={styles.stage} data-status={stage.phase_status}>
                <span className={styles.stageIndex} aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className={styles.stageStatus}>{STATUS_LABEL[stage.phase_status]}</span>
                <h3 className={styles.stageName}>{stage.name}</h3>
                <p className={styles.stageDates}>
                  <time dateTime={stage.starts_at}>{formatDate(stage.starts_at)}</time>
                  {' – '}
                  <time dateTime={stage.ends_at}>{formatDate(stage.ends_at)}</time>
                </p>
                {stage.description && <p className={styles.stageText}>{stage.description}</p>}
                <div className={styles.stageVideos}>
                  <StageVideos title={`Orientações: ${stage.name}`} videos={stage.videos} />
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
