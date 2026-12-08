import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type ReactNode, type SyntheticEvent } from 'react';
import { usePageHeader } from '@/shared/lib/page-header';
import {
  Alert,
  Avatar,
  Button,
  CourseLabel,
  IconLock,
  IconUsers,
  LoadError,
  Spinner,
  notify,
} from '@/shared/ui';
import { fetchMyProfile, updateMyProfile } from '../api/my-profile.api';
import { getProfileErrorMessage } from '../api/profile.api';
import { ABOUT_MAX, type MyProfile } from '../types';
import styles from './ProfilePage.module.css';

const KEY = ['me', 'profile'] as const;

/** "Meu perfil": dados acadêmicos só para leitura e o texto "Sobre mim", editável. */
export function ProfilePage() {
  usePageHeader('Meu perfil', 'Seus dados e a apresentação que outras pessoas veem.');
  const query = useQuery({ queryKey: KEY, queryFn: fetchMyProfile });

  if (query.isLoading) return <Spinner label="Carregando perfil…" />;
  if (query.isError || !query.data) {
    return <LoadError what="seu perfil" onRetry={() => void query.refetch()} />;
  }
  return <ProfileCard profile={query.data} />;
}

function ProfileCard({ profile }: { profile: MyProfile }) {
  const queryClient = useQueryClient();
  const [about, setAbout] = useState(profile.about);
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: updateMyProfile,
    onSuccess: (saved) => {
      queryClient.setQueryData(KEY, saved);
      setAbout(saved.about);
      notify.success('Perfil atualizado.');
    },
    onError: (e) => setError(getProfileErrorMessage(e)),
  });

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    save.mutate({ about });
  }

  const fieldId = useId();
  const hintId = `${fieldId}-hint`;
  const counterId = `${fieldId}-counter`;
  const length = about.length;
  const remaining = ABOUT_MAX - length;
  const nearLimit = remaining <= 50;

  const facts: [string, ReactNode][] = [
    ['E-mail', profile.email],
    ['Matrícula', profile.registration_number],
    ['Curso', <CourseLabel key="curso" name={profile.course.name} />],
    ['Período', `${profile.term}º`],
  ];

  return (
    <div className={styles.layout}>
      {/* Identidade: dados acadêmicos, só leitura. */}
      <section className={styles.identity} aria-labelledby="profile-data">
        <div className={styles.identityHead}>
          <Avatar name={profile.name} size="lg" />
          <div className={styles.identityName}>
            <h2 id="profile-data" className={styles.srOnly}>
              Dados acadêmicos
            </h2>
            <p className={styles.name}>{profile.name}</p>
            <p className={styles.subtitle}>
              <CourseLabel name={profile.course.name} /> · {profile.term}º{' '}período
            </p>
          </div>
        </div>
        <dl className={styles.facts}>
          {facts.map(([label, value]) => (
            <div key={label} className={styles.fact}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p className={styles.readOnly}>
          <IconLock size={14} aria-hidden="true" />
          Dados acadêmicos só para leitura.
        </p>
      </section>

      {/* Apresentação: o único campo que o aluno edita. */}
      <form className={styles.about} onSubmit={handleSubmit} noValidate>
        <div className={styles.aboutHead}>
          <label htmlFor={fieldId} className={styles.aboutTitle}>
            Sobre mim
          </label>
          <p className={styles.aboutIntro}>
            Conte em poucas linhas quem você é, o que gosta de fazer e como pode contribuir com uma
            equipe.
          </p>
        </div>

        <div className={styles.audience}>
          <IconUsers size={18} aria-hidden="true" />
          <p id={hintId}>
            Aparece para a liderança das equipes que você pedir para entrar, para seus colegas,
            professores do curso do desafio e a administração.
          </p>
        </div>

        <div className={styles.editor}>
          <textarea
            id={fieldId}
            className={styles.textarea}
            maxLength={ABOUT_MAX}
            rows={8}
            value={about}
            onChange={(event) => setAbout(event.target.value)}
            placeholder="Ex.: Sou do 3º período, curto programação e design de interfaces e quero aprender a trabalhar com dados."
            aria-describedby={`${hintId} ${counterId}`}
          />
          <div className={styles.editorFooter}>
            {/* Barra só visual; o número ao lado é o que leitores de tela leem. */}
            <span className={styles.meter} aria-hidden="true">
              <span
                className={styles.meterFill}
                data-near={nearLimit || undefined}
                style={{ transform: `scaleX(${length / ABOUT_MAX})` }}
              />
            </span>
            <span id={counterId} className={styles.counter} data-near={nearLimit || undefined}>
              {length}/{ABOUT_MAX}
            </span>
          </div>
          {/* Aviso falado só perto do limite, para não anunciar cada tecla. */}
          <span className={styles.srOnly} aria-live="polite">
            {nearLimit ? `Restam ${remaining} caracteres.` : ''}
          </span>
        </div>

        {error && (
          <Alert tone="danger" title="Não foi possível salvar">
            {error}
          </Alert>
        )}
        <div className={styles.actions}>
          <Button type="submit" loading={save.isPending}>
            Salvar
          </Button>
        </div>
      </form>
    </div>
  );
}
