import { useSearchParams } from 'react-router-dom';
import { usePageHeader } from '@/shared/lib/page-header';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui';
import type { AdminUserKind } from '../api/users.api';
import { UsersTab } from '../components/UsersTab';

const TABS: { value: string; label: string; kind: AdminUserKind }[] = [
  { value: 'alunos', label: 'Alunos', kind: 'students' },
  { value: 'professores', label: 'Professores', kind: 'teachers' },
  { value: 'avaliadores', label: 'Avaliadores externos', kind: 'external-evaluators' },
];

/** Usuários da plataforma por perfil (GET/PATCH /api/admin/{students|teachers|external-evaluators}). */
export function UsersPage() {
  usePageHeader(
    'Usuários',
    'Consulte, edite e ative ou desative alunos, professores e avaliadores.',
  );
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.value === params.get('aba')) ? params.get('aba')! : 'alunos';

  return (
    <Tabs value={tab} onValueChange={(value) => setParams({ aba: value }, { replace: true })}>
      <TabsList aria-label="Perfis">
        {TABS.map((t) => (
          <TabsTrigger key={t.value} value={t.value}>
            {t.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {TABS.map((t) => (
        <TabsContent key={t.value} value={t.value}>
          <UsersTab kind={t.kind} />
        </TabsContent>
      ))}
    </Tabs>
  );
}
