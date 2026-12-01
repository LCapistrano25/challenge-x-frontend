import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { getApiError, getFieldErrors } from '@/shared/lib/api-error';
import { usePageHeader } from '@/shared/lib/page-header';
import { Button, Select, TextField, notify } from '@/shared/ui';
import { createEdition } from '../api/editions.api';
import { EditionsTable } from '../components/EditionsTable';
import { QueryState, Section } from '../components/Section';
import { useEditions, useInvalidateEdition } from '../hooks/useEditions';
import { describeSetupError } from '../lib/errors';
import styles from '../components/Admin.module.css';

const SEMESTER_OPTIONS = [
  { value: '1', label: '1º semestre' },
  { value: '2', label: '2º semestre' },
];

/** /admin/edicoes — lista e cadastro de edições (GET/POST /api/admin/editions). */
export function EditionsPage() {
  usePageHeader('Edições', 'Cadastre e configure as edições do Desafio X.');
  const query = useEditions();

  return (
    <div className={styles.page}>
      <CreateEditionForm />
      <Section title="Edições cadastradas">
        <QueryState
          query={query}
          loadingLabel="Carregando edições"
          errorTitle="Não foi possível carregar as edições."
          isEmpty={(d) => d.length === 0}
          emptyTitle="Nenhuma edição cadastrada"
          emptyDescription="Use o formulário acima para cadastrar a primeira edição."
        >
          {(editions) => <EditionsTable editions={editions} />}
        </QueryState>
      </Section>
    </div>
  );
}

function CreateEditionForm() {
  const navigate = useNavigate();
  const invalidate = useInvalidateEdition();
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [semester, setSemester] = useState('1');
  const [name, setName] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const create = useMutation({
    mutationFn: () =>
      createEdition({
        year: Number(year),
        semester: Number(semester) as 1 | 2,
        name: name.trim() || null,
      }),
    onSuccess: (edition) => {
      notify.success('Edição cadastrada.');
      void invalidate();
      void navigate(`/admin/edicoes/${edition.id}`);
    },
    onError: (error) => {
      if (getApiError(error)?.code === 'edition_exists') {
        setErrors({ semester: 'Já existe edição para este ano e semestre.' });
        return;
      }
      const fields = getFieldErrors(error);
      if (Object.keys(fields).length) setErrors(fields);
      else notify.error(describeSetupError(error, 'Não foi possível cadastrar a edição.'));
    },
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const y = Number(year);
    if (!Number.isInteger(y) || y < 2000 || y > 2100) {
      setErrors({ year: 'Informe um ano válido.' });
      return;
    }
    setErrors({});
    create.mutate();
  }

  return (
    <Section
      title="Nova edição"
      description="Ano e semestre identificam a edição e não se repetem."
    >
      <form className={styles.formGrid} onSubmit={handleSubmit} noValidate>
        <TextField
          label="Ano *"
          type="number"
          value={year}
          onChange={(e) => setYear(e.target.value)}
          error={errors.year}
        />
        <Select
          label="Semestre *"
          options={SEMESTER_OPTIONS}
          value={semester}
          onChange={(e) => setSemester(e.target.value)}
          error={errors.semester}
        />
        <TextField
          label="Nome"
          maxLength={100}
          placeholder={`Desafio X ${year}/${semester}`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />
        <Button type="submit" loading={create.isPending}>
          Cadastrar edição
        </Button>
      </form>
      <p className={styles.muted}>
        Depois de cadastrar, você será levado à página da edição para configurar ODS, categorias,
        desafios, critérios e etapas.
      </p>
    </Section>
  );
}
