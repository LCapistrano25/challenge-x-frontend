import { http } from '@/shared/lib/http';
import type { CourseSummary, SdgSummary } from '@/shared/types/api';
import type { AdminEdition } from '../types';

// Tipos do contrato (docs/api/openapi.yaml → components/schemas), com os nomes da API.

export type Edition = AdminEdition;

export interface EditionCreate {
  year: number;
  semester: 1 | 2;
  name?: string | null;
}

export interface EditionUpdate {
  name?: string | null;
  min_members?: number;
  max_members?: number;
}

/** Sdg (ODS habilitada na edição) / PublicSdg (catálogo GET /api/sdgs) */
export interface Sdg extends SdgSummary {
  description: string | null;
  icon: string | null;
}

/** Category */
export interface Category {
  id: number;
  edition_id: number;
  name: string;
  description: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CategoryWrite {
  name?: string;
  description?: string | null;
  active?: boolean;
}

/** Challenge */
export interface Challenge {
  id: number;
  edition_id: number;
  course: CourseSummary;
  sdg: SdgSummary;
  description: string;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ChallengeWrite {
  course_id?: number;
  sdg_id?: number;
  description?: string;
  active?: boolean;
}

// --- Edições ---

/** POST /api/admin/editions */
export async function createEdition(input: EditionCreate): Promise<Edition> {
  const { data } = await http.post<Edition>('/api/admin/editions', input);
  return data;
}

/** GET /api/admin/editions/{edition_id} */
export async function fetchEdition(editionId: number): Promise<Edition> {
  const { data } = await http.get<Edition>(`/api/admin/editions/${editionId}`);
  return data;
}

/** PATCH /api/admin/editions/{edition_id} — nome e limites de equipe (congelados após publicar). */
export async function updateEdition(editionId: number, input: EditionUpdate): Promise<Edition> {
  const { data } = await http.patch<Edition>(`/api/admin/editions/${editionId}`, input);
  return data;
}

/** POST /api/admin/editions/{edition_id}/publish — multipart com o PDF do edital (RF09). */
export async function publishEdition(editionId: number, notice: File): Promise<Edition> {
  const body = new FormData();
  body.append('notice_file', notice);
  const { data } = await http.post<Edition>(`/api/admin/editions/${editionId}/publish`, body);
  return data;
}

/** POST /api/admin/editions/{edition_id}/close — irreversível, exige confirm: true. */
export async function closeEdition(editionId: number): Promise<Edition> {
  const { data } = await http.post<Edition>(`/api/admin/editions/${editionId}/close`, {
    confirm: true,
  });
  return data;
}

/** PublicationReadiness — `pending` traz uma mensagem por pendência; `published_edition` é global. */
export interface PublicationReadiness {
  ready: boolean;
  pending: Record<string, string>;
}

/** GET /api/admin/editions/{edition_id}/publication-readiness */
export async function fetchPublicationReadiness(editionId: number): Promise<PublicationReadiness> {
  const { data } = await http.get<PublicationReadiness>(
    `/api/admin/editions/${editionId}/publication-readiness`,
  );
  return data;
}

/** DELETE /api/admin/editions/{edition_id} — só edição em configuração; 204 sem corpo. */
export async function deleteEdition(editionId: number): Promise<void> {
  await http.delete(`/api/admin/editions/${editionId}`);
}

// --- ODS ---

/** GET /api/sdgs — catálogo de ODS ativas. */
export async function fetchSdgCatalog(): Promise<Sdg[]> {
  const { data } = await http.get<Sdg[]>('/api/sdgs');
  return data;
}

/** GET /api/admin/editions/{edition_id}/sdgs */
export async function fetchEditionSdgs(editionId: number): Promise<Sdg[]> {
  const { data } = await http.get<Sdg[]>(`/api/admin/editions/${editionId}/sdgs`);
  return data;
}

/** PUT /api/admin/editions/{edition_id}/sdgs — conjunto completo. */
export async function saveEditionSdgs(editionId: number, sdgIds: number[]): Promise<Sdg[]> {
  const { data } = await http.put<Sdg[]>(`/api/admin/editions/${editionId}/sdgs`, {
    sdg_ids: sdgIds,
  });
  return data;
}

/** GET /api/courses — cursos ativos. */
export async function fetchCourses(): Promise<CourseSummary[]> {
  const { data } = await http.get<CourseSummary[]>('/api/courses');
  return data;
}

// --- Categorias ---

export async function fetchCategories(editionId: number): Promise<Category[]> {
  const { data } = await http.get<Category[]>(`/api/admin/editions/${editionId}/categories`);
  return data;
}

export async function createCategory(editionId: number, input: CategoryWrite): Promise<Category> {
  const { data } = await http.post<Category>(`/api/admin/editions/${editionId}/categories`, input);
  return data;
}

export async function updateCategory(categoryId: number, input: CategoryWrite): Promise<Category> {
  const { data } = await http.patch<Category>(`/api/admin/categories/${categoryId}`, input);
  return data;
}

export async function deleteCategory(categoryId: number): Promise<void> {
  await http.delete(`/api/admin/categories/${categoryId}`);
}

// --- Desafios ---

export async function fetchChallenges(editionId: number): Promise<Challenge[]> {
  const { data } = await http.get<Challenge[]>(`/api/admin/editions/${editionId}/challenges`);
  return data;
}

export async function createChallenge(
  editionId: number,
  input: ChallengeWrite,
): Promise<Challenge> {
  const { data } = await http.post<Challenge>(`/api/admin/editions/${editionId}/challenges`, input);
  return data;
}

export async function updateChallenge(
  challengeId: number,
  input: ChallengeWrite,
): Promise<Challenge> {
  const { data } = await http.patch<Challenge>(`/api/admin/challenges/${challengeId}`, input);
  return data;
}
