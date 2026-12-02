import { useSearchParams } from 'react-router-dom';
import { cn } from '@/shared/lib/cn';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui';
import { CategoriesSection } from '../components/CategoriesSection';
import { ChallengesSection } from '../components/ChallengesSection';
import { EditionSdgsSection } from '../components/EditionSdgsSection';
import { SdgCatalogSection } from '../components/SdgCatalogSection';
import { setupStateView } from '../components/setup/SetupState';
import { useAdminEdition } from '../hooks/useAdminEdition';
import { useCategories, useChallenges, useEditionSdgs, useSdgCatalog } from '../hooks/useEditions';
import { useSetupHeader } from '../hooks/useSetupHeader';
import type { AdminEdition } from '../types';
import styles from '../components/Admin.module.css';
import count from '../components/TabCount.module.css';

const READY = { isLoading: false, isError: false, error: null, refetch: () => undefined };
const TABS = ['ods', 'categorias', 'desafios', 'catalogo'] as const;
type TabKey = (typeof TABS)[number];

function TabLabel({
  text,
  total,
  required,
}: {
  text: string;
  total: number | undefined;
  /** Item obrigatório para publicar: a contagem zerada pede atenção. */
  required?: boolean;
}) {
  return (
    <>
      {text}
      {total !== undefined && (
        <span className={cn(count.count, required && total === 0 && count.warn)}>{total}</span>
      )}
    </>
  );
}

function Panel({ edition }: { edition: AdminEdition }) {
  const [params, setParams] = useSearchParams();
  const requested = params.get('aba');
  const tab: TabKey = TABS.find((key) => key === requested) ?? 'ods';
  const select = (next: string) =>
    setParams(
      (current) => {
        const copy = new URLSearchParams(current);
        copy.set('aba', next);
        return copy;
      },
      { replace: true },
    );

  const sdgs = useEditionSdgs(edition.id);
  const categories = useCategories(edition.id);
  const challenges = useChallenges(edition.id);
  const catalog = useSdgCatalog();
  const setup = edition.status === 'SETUP';

  return (
    <Tabs value={tab} onValueChange={select}>
      <TabsList aria-label="ODS, categorias e desafios">
        <TabsTrigger value="ods">
          <TabLabel text="ODS" total={sdgs.data?.length} />
        </TabsTrigger>
        <TabsTrigger value="categorias">
          <TabLabel text="Categorias" total={categories.data?.length} required={setup} />
        </TabsTrigger>
        <TabsTrigger value="desafios">
          <TabLabel text="Desafios" total={challenges.data?.length} required={setup} />
        </TabsTrigger>
        <TabsTrigger value="catalogo">
          <TabLabel text="Catálogo de ODS" total={catalog.data?.length} />
        </TabsTrigger>
      </TabsList>
      <TabsContent value="ods">
        <EditionSdgsSection edition={edition} />
      </TabsContent>
      <TabsContent value="categorias">
        <CategoriesSection edition={edition} />
      </TabsContent>
      <TabsContent value="desafios">
        <ChallengesSection edition={edition} onNeedSdgs={() => select('ods')} />
      </TabsContent>
      <TabsContent value="catalogo">
        <SdgCatalogSection />
      </TabsContent>
    </Tabs>
  );
}

/** /admin/ods-desafios — ODS, categorias e desafios da "Edição atual", uma aba por item. */
export function OdsChallengesPage() {
  const editions = useAdminEdition();
  useSetupHeader('ODS, categorias e desafios', 'EDIÇÕES');
  const state = setupStateView(editions, READY);
  const { edition } = editions;

  if (state || !edition) return state;
  return (
    // key: trocar de edição descarta formulários e seleções da anterior.
    <div key={edition.id} className={styles.page}>
      <Panel edition={edition} />
    </div>
  );
}
