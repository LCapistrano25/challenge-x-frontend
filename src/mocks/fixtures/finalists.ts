/** Avaliador externo: finalistas e avaliação final (GET/PUT /api/evaluator/finalists…). */
import { http, HttpResponse } from 'msw';
import type {
  FinalEvaluation,
  FinalEvaluationWrite,
  FinalForm,
  FinalistRow,
} from '@/features/evaluations';
import { publicProjects } from './academic-home';

export const finalForm: FinalForm = {
  id: 4,
  edition_id: 3,
  title: 'Avaliação da Apresentação Final',
  published: true,
  questions: [
    { id: 61, order: 1, prompt: 'Clareza e qualidade do pitch', kind: 'SCORE', max_score: '10.00' },
    { id: 62, order: 2, prompt: 'Conceito geral do projeto', kind: 'CONCEPT', max_score: null },
    { id: 63, order: 3, prompt: 'Pontos fortes e sugestões', kind: 'TEXT', max_score: null },
  ],
  created_at: '2026-10-22T16:00:00Z',
  updated_at: '2026-10-22T16:00:00Z',
};

const finalistIds = [40, 41, 42];
const teams = ['Equipe Aurora', 'Equipe Mente Sã', 'Equipe Lumen'];

function initialEvaluations(): Map<number, FinalEvaluation> {
  return new Map([
    [
      42,
      {
        id: 302,
        status: 'EVALUATED',
        comment: 'Apresentação objetiva.',
        answers: [
          { question_id: 61, kind: 'SCORE', value: '9.00', text: null },
          { question_id: 62, kind: 'CONCEPT', value: null, text: 'Excelente' },
          { question_id: 63, kind: 'TEXT', value: null, text: 'Ótima validação com usuários.' },
        ],
        finalized_at: '2026-11-10T14:00:00Z',
        created_at: '2026-11-10T13:00:00Z',
        updated_at: '2026-11-10T14:00:00Z',
      },
    ],
  ]);
}

let evaluations = initialEvaluations();

export function resetFinalists() {
  evaluations = initialEvaluations();
}

const error = (status: number, code: string, message: string) =>
  HttpResponse.json({ error: { code, message, details: null } }, { status });

function rows(): FinalistRow[] {
  return finalistIds.map((id, index) => ({
    project: publicProjects.find((p) => p.id === id)!,
    team: { id: 100 + index, name: teams[index]!, code: `DXF${index}00` },
    my_evaluation_status: evaluations.get(id)?.status ?? 'PENDING',
  }));
}

/** `allowed` diz se a sessão simulada é de avaliador externo. */
export function buildFinalistsMock(allowed: () => boolean) {
  const guard = () =>
    allowed() ? null : error(403, 'forbidden', 'Acesso restrito a avaliadores externos.');

  return [
    http.get('*/api/evaluator/finalists', ({ request }) => {
      const denied = guard();
      if (denied) return denied;
      const list = rows();
      const url = new URL(request.url);
      const page = Number(url.searchParams.get('page') ?? 1);
      const size = Number(url.searchParams.get('page_size') ?? 20);
      return HttpResponse.json({
        count: list.length,
        next: page * size < list.length ? 'next' : null,
        previous: page > 1 ? 'previous' : null,
        results: list.slice((page - 1) * size, page * size),
      });
    }),
    http.get('*/api/evaluator/finalists/:projectId/final-evaluation', ({ params }) => {
      const denied = guard();
      if (denied) return denied;
      const id = Number(params.projectId);
      const row = rows().find((r) => r.project.id === id);
      if (!row) return error(404, 'not_found', 'Projeto não encontrado.');
      return HttpResponse.json({
        project: row.project,
        form: finalForm,
        evaluation: evaluations.get(id) ?? null,
      });
    }),
    http.put(
      '*/api/evaluator/finalists/:projectId/final-evaluation',
      async ({ params, request }) => {
        const denied = guard();
        if (denied) return denied;
        const id = Number(params.projectId);
        if (!finalistIds.includes(id)) return error(404, 'not_found', 'Projeto não encontrado.');
        const current = evaluations.get(id);
        if (current?.status === 'EVALUATED') {
          return error(
            409,
            'final_evaluation_already_finalized',
            'A avaliação final já foi finalizada.',
          );
        }
        const body = (await request.json()) as FinalEvaluationWrite;
        const answers = finalForm.questions.flatMap((q) => {
          const a = body.answers.find((item) => item.question_id === q.id);
          if (!a) return [];
          return [
            { question_id: q.id, kind: q.kind, value: a.value ?? null, text: a.text ?? null },
          ];
        });
        const invalidScore = finalForm.questions.some((q) => {
          const value = answers.find((item) => item.question_id === q.id)?.value;
          return q.kind === 'SCORE' && value != null && Number(value) > Number(q.max_score);
        });
        const incomplete = finalForm.questions.some((q) => {
          const a = answers.find((item) => item.question_id === q.id);
          return q.kind === 'SCORE' ? !a?.value : !a?.text?.trim();
        });
        if (invalidScore || (body.status === 'EVALUATED' && incomplete)) {
          return error(400, 'validation_error', 'Responda todas as perguntas dentro dos limites.');
        }
        if (body.status === 'EVALUATED' && !body.comment?.trim()) {
          return error(400, 'validation_error', 'Escreva o parecer final.');
        }
        const now = new Date().toISOString();
        const saved: FinalEvaluation = {
          id: current?.id ?? 300 + id,
          status: body.status,
          comment: body.comment ?? null,
          answers,
          finalized_at: body.status === 'EVALUATED' ? now : null,
          created_at: current?.created_at ?? now,
          updated_at: now,
        };
        evaluations.set(id, saved);
        return HttpResponse.json(saved);
      },
    ),
  ];
}
