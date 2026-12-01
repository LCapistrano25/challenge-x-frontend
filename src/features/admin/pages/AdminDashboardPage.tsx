import { EditionsSection } from '../components/EditionsSection';

export function AdminDashboardPage() {
  return (
    <main style={{ display: 'grid', gap: '1.5rem' }}>
      <header>
        <h1>Painel administrativo</h1>
        <p>Gerencie as edições, acompanhe suas configurações e controle suas publicações.</p>
      </header>

      <EditionsSection />
    </main>
  );
}
