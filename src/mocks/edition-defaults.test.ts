import type { Category, Criterion } from '@/features/admin';
import { http } from '@/shared/lib/http';

describe('mock: edição nova (pré-carga da API)', () => {
  beforeEach(() =>
    http.post('/api/auth/sessions/password', { email: 'admin@exemplo.com', password: '123456' }),
  );

  const create = async () =>
    (
      await http.post<{ id: number }>('/api/admin/editions', {
        year: 2031,
        semester: 1,
        name: null,
      })
    ).data;

  it('nasce com as 2 categorias e os 7 critérios do Quadro 1', async () => {
    const { id } = await create();
    const { data: categories } = await http.get<Category[]>(`/api/admin/editions/${id}/categories`);
    const { data: criteria } = await http.get<Criterion[]>(`/api/admin/editions/${id}/criteria`);

    expect(categories.map((c) => [c.name, c.active])).toEqual([
      ['A) Protótipos e Artefatos', true],
      ['B) Processos, Protocolos, Metodologias e Ferramentas', true],
    ]);
    expect(criteria.map((c) => [c.name, c.tiebreak_order])).toEqual([
      ['Observância das regras propostas', 1],
      ['Aplicabilidade do Projeto', null],
      ['Responsabilidade Social junto à comunidade externa', null],
      ['Clareza e objetividade dos resultados', 2],
      ['Potencial de Inovação', null],
      ['Criatividade na Solução do Problema', null],
      ['Potencial técnico-científico', null],
    ]);
    expect(criteria[1]!.rubric).toBe(
      'Insatisfatório (0 a 2,5): Não atendeu à temática proposta.\nRegular (2,6 a 5,0): Elaborou o projeto parcialmente.\nBom (5,1 a 7,4): Elaborou o projeto, mas não resultou em ação aplicável.\nExcelente (7,5 a 10): O projeto possui aplicação prática.',
    );
  });

  it('desempate ocupado é recusado', async () => {
    const { id } = await create();
    await expect(
      http.post(`/api/admin/editions/${id}/criteria`, { name: 'Outro', tiebreak_order: 1 }),
    ).rejects.toMatchObject({
      response: { status: 409, data: { error: { code: 'tiebreak_order_taken' } } },
    });
  });
});
