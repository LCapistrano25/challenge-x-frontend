import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode, type SyntheticEvent } from 'react';
import { usePageHeader } from '@/shared/lib/page-header';
import { Alert, Button, LoadError, Spinner, Textarea, notify, CourseLabel } from '@/shared/ui';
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

  const facts: [string, ReactNode][] = [
    ['Nome', profile.name],
    ['E-mail', profile.email],
    ['Matrícula', profile.registration_number],
    ['Curso', <CourseLabel key="curso" name={profile.course.name} />],
    ['Período', `${profile.term}º`],
  ];

  return (
    <section className={styles.card} aria-labelledby="profile-data">
      <h2 id="profile-data" className={styles.title}>
        Dados acadêmicos
      </h2>
      <dl className={styles.facts}>
        {facts.map(([label, value]) => (
          <div key={label} className={styles.fact}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <Textarea
          label="Sobre mim"
          maxLength={ABOUT_MAX}
          rows={5}
          value={about}
          onChange={(event) => setAbout(event.target.value)}
          hint="Aparece para a liderança das equipes que você pedir para entrar, para seus colegas, professores do curso do desafio e a administração."
        />
        {error && (
          <Alert tone="danger" title="Não foi possível salvar">
            {error}
          </Alert>
        )}
        <div>
          <Button type="submit" loading={save.isPending}>
            Salvar
          </Button>
        </div>
      </form>
    </section>
  );
}
