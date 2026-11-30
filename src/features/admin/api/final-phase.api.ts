/** Fase final da edição: formulário dos avaliadores externos e resultado (RF12, RF15, RF42). */
import type { FinalForm } from '@/features/evaluations';
import { http } from '@/shared/lib/http';
import type { EditionResults, FinalFormWrite } from '../types';

const base = (editionId: number) => `/api/admin/editions/${editionId}`;

/** GET …/final-form — 404 enquanto a edição não tem formulário. */
export async function fetchFinalForm(editionId: number): Promise<FinalForm> {
  const { data } = await http.get<FinalForm>(`${base(editionId)}/final-form`);
  return data;
}

/** PUT …/final-form — cria ou substitui título e perguntas. */
export async function saveFinalForm(editionId: number, input: FinalFormWrite): Promise<FinalForm> {
  const { data } = await http.put<FinalForm>(`${base(editionId)}/final-form`, input);
  return data;
}

/** POST …/final-form/publish */
export async function publishFinalForm(editionId: number): Promise<FinalForm> {
  const { data } = await http.post<FinalForm>(`${base(editionId)}/final-form/publish`);
  return data;
}

/**
 * GET …/results — PROPOSTA (docs/pedido-backend-consulta-resultado.md): o contrato ainda não tem
 * a consulta; enquanto o servidor responder 404, a tela mostra só o retorno das ações.
 */
export async function fetchResults(editionId: number): Promise<EditionResults> {
  const { data } = await http.get<EditionResults>(`${base(editionId)}/results`);
  return data;
}

export type ResultsAction =
  | { step: 'calculate' }
  | { step: 'finalists'; projectIds?: number[] }
  | { step: 'awards' }
  | { step: 'homologate' };

const ACTION_PATH: Record<ResultsAction['step'], string> = {
  calculate: 'results/calculate',
  finalists: 'finalists',
  awards: 'awards/calculate',
  homologate: 'results/homologate',
};

/** POST das quatro ações do resultado; todas devolvem o EditionResults atualizado. */
export async function runResultsAction(
  editionId: number,
  action: ResultsAction,
): Promise<EditionResults> {
  const body =
    action.step === 'finalists' && action.projectIds
      ? { project_ids: action.projectIds }
      : undefined;
  const { data } = await http.post<EditionResults>(
    `${base(editionId)}/${ACTION_PATH[action.step]}`,
    body,
  );
  return data;
}
