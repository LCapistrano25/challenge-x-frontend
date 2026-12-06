import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http as mockHttp, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { buildStudentDashboard } from '@/mocks/fixtures/academic-home';
import { buildProjectTeam, buildSeededProject } from '@/mocks/fixtures/deliverables';
import { server } from '@/mocks/server';
import { http } from '@/shared/lib/http';
import { ProjectRegistrationPage } from './ProjectRegistrationPage';
import { TeamProjectPage } from './TeamProjectPage';

const incomplete = {
  ...buildSeededProject(),
  category: null,
  details_editable_until: '2099-05-20T15:30:00Z',
};

describe('Projeto sem eixo depois da formação', () => {
  it('salva os textos e a liderança não volta ao cadastro', async () => {
    await http.post('/api/auth/sessions/password', {
      email: 'lider.projeto@exemplo.com',
      password: '123456',
    });
    server.use(
      mockHttp.get('*/api/me/dashboard', () => {
        const dashboard = buildStudentDashboard();
        return HttpResponse.json({
          ...dashboard,
          team: { ...buildProjectTeam(), formation_extended_until: null },
          stages: dashboard.stages.map((item) =>
            item.stage.kind === 'FORMATION'
              ? { ...item, stage: { ...item.stage, phase_status: 'FINISHED' } }
              : item,
          ),
        });
      }),
      mockHttp.get('*/api/teams/:teamId/project', () => HttpResponse.json(incomplete)),
      // Como a API: salvar os textos não cria o eixo.
      mockHttp.put('*/api/teams/:teamId/project/details', () => HttpResponse.json(incomplete)),
    );
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/academico/projeto/novo']}>
          <Routes>
            <Route path="/academico/projeto/novo" element={<ProjectRegistrationPage />} />
            <Route path="/academico/projeto" element={<TeamProjectPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const user = userEvent.setup({ delay: null });
    const form = within(await screen.findByRole('region', { name: 'Dados do projeto' }));
    await user.click(form.getByRole('checkbox', { name: /Declaro que os integrantes/ }));
    await user.click(form.getByRole('button', { name: /Salvar|Cadastrar/ }));

    expect(
      await screen.findByRole('region', { name: 'Histórico de alterações' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Falta escolher o eixo temático.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Editar textos' })).toBeInTheDocument();
  });
});
