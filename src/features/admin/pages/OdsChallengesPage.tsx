import { CategoriesSection } from '../components/CategoriesSection';
import { ChallengesSection } from '../components/ChallengesSection';
import { EditionSdgsSection } from '../components/EditionSdgsSection';
import { SdgCatalogSection } from '../components/SdgCatalogSection';
import { setupStateView } from '../components/setup/SetupState';
import { useAdminEdition } from '../hooks/useAdminEdition';
import { useSetupHeader } from '../hooks/useSetupHeader';
import styles from '../components/Admin.module.css';

const READY = { isLoading: false, isError: false, error: null, refetch: () => undefined };

/** /admin/ods-desafios — ODS, categorias e desafios da "Edição atual" do cabeçalho. */
export function OdsChallengesPage() {
  const editions = useAdminEdition();
  useSetupHeader('ODS, categorias e desafios', 'EDIÇÕES');
  const state = setupStateView(editions, READY);
  const { edition } = editions;

  if (state || !edition) return state;
  return (
    // key: trocar de edição descarta formulários e seleções da anterior.
    <div key={edition.id} className={styles.page}>
      <EditionSdgsSection edition={edition} />
      <CategoriesSection edition={edition} />
      <ChallengesSection edition={edition} />
      <SdgCatalogSection />
    </div>
  );
}
