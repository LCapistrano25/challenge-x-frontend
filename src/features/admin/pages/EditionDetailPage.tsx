import { useParams } from 'react-router-dom';
import { usePageHeader } from '@/shared/lib/page-header';
import { Alert, ButtonLink, Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui';
import { CategoriesSection } from '../components/CategoriesSection';
import { ChallengesSection } from '../components/ChallengesSection';
import { EditionSdgsSection } from '../components/EditionSdgsSection';
import { EditionSettingsSection } from '../components/EditionSettingsSection';
import { QueryState } from '../components/Section';
import { selectAdminEdition } from '../hooks/useAdminEdition';
import { useEdition } from '../hooks/useEditions';
import { editionName } from '../lib/editions';
import styles from '../components/Admin.module.css';

const TABS = [
  { value: 'ods', label: 'ODS', Component: EditionSdgsSection },
  { value: 'categorias', label: 'Categorias', Component: CategoriesSection },
  { value: 'desafios', label: 'Desafios', Component: ChallengesSection },
];

const SETUP_LINKS = [
  { to: '/admin/etapas', label: 'Etapas' },
  { to: '/admin/criterios-rubricas', label: 'Critérios e rubricas' },
];

/** /admin/edicoes/:editionId — configuração completa de uma edição. */
export function EditionDetailPage() {
  const editionId = Number(useParams().editionId);
  const query = useEdition(editionId);
  usePageHeader(
    query.data ? editionName(query.data) : 'Edição',
    'Configure a edição antes de publicar o edital.',
  );

  return (
    <div className={styles.page}>
      <div>
        <ButtonLink to="/admin/edicoes" variant="ghost" size="small">
          ← Voltar para edições
        </ButtonLink>
      </div>
      <QueryState
        query={query}
        loadingLabel="Carregando edição"
        errorTitle="Não foi possível carregar a edição."
      >
        {(edition) => (
          <>
            {edition.status === 'CLOSED' && (
              <Alert tone="warning" title="Edição encerrada">
                Nenhum dado pode ser alterado após o encerramento.
              </Alert>
            )}
            <EditionSettingsSection key={edition.id} edition={edition} />
            <div className={styles.actions}>
              {SETUP_LINKS.map(({ to, label }) => (
                <ButtonLink
                  key={to}
                  to={to}
                  variant="secondary"
                  size="small"
                  // Etapas e critérios seguem o seletor "Edição atual": já abrem nesta edição.
                  onClick={() => selectAdminEdition(edition.id)}
                >
                  {label}
                </ButtonLink>
              ))}
            </div>
            <Tabs defaultValue="ods">
              <TabsList aria-label="Configuração da edição">
                {TABS.map((t) => (
                  <TabsTrigger key={t.value} value={t.value}>
                    {t.label}
                  </TabsTrigger>
                ))}
              </TabsList>
              {TABS.map(({ value, Component }) => (
                <TabsContent key={value} value={value}>
                  <Component edition={edition} />
                </TabsContent>
              ))}
            </Tabs>
          </>
        )}
      </QueryState>
    </div>
  );
}
