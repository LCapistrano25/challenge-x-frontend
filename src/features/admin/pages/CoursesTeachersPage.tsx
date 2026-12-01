import { usePageHeader } from '@/shared/lib/page-header';
import { Alert, ButtonLink } from '@/shared/ui';
import { EmailDomainsSection } from '../components/EmailDomainsSection';

export function CoursesTeachersPage() {
  usePageHeader(
    'Cursos, professores e domínios',
    'Gerencie os domínios institucionais habilitados e acompanhe o cadastro administrativo.',
  );

  return (
    <div style={{ display: 'grid', gap: '2rem', padding: '1.5rem 0' }}>
      <EmailDomainsSection />
      <Alert
        tone="info"
        title="Professores e cursos"
        action={
          <ButtonLink to="/admin/professores" variant="secondary" size="small">
            Ver professores
          </ButtonLink>
        }
      >
        Os vínculos dos professores ficam em Professores. O cadastro de cursos ainda está pendente
        na interface; use o Django Admin ou a API.
      </Alert>
    </div>
  );
}
