import { http } from '@/shared/lib/http';

export type EditionStatus = 'SETUP' | 'PUBLISHED' | 'IN_PROGRESS' | 'CLOSED';

export interface Edition {
  id: number;
  year: number;
  semester: 1 | 2;
  name: string | null;
  status: EditionStatus;
  notice_url: string | null;
  min_members: number;
  max_members: number;
  published_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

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

export async function fetchEditions(): Promise<Edition[]> {
  const { data } = await http.get<Edition[]>('/api/admin/editions');
  return data;
}

export async function createEdition(input: EditionCreate): Promise<Edition> {
  const { data } = await http.post<Edition>('/api/admin/editions', input);
  return data;
}

export async function updateEdition(editionId: number, input: EditionUpdate): Promise<Edition> {
  const { data } = await http.patch<Edition>(`/api/admin/editions/${editionId}`, input);
  return data;
}

export async function publishEdition(editionId: number, noticeFile: File): Promise<Edition> {
  const formData = new FormData();
  formData.append('notice_file', noticeFile);

  const { data } = await http.post<Edition>(`/api/admin/editions/${editionId}/publish`, formData);
  return data;
}

export async function closeEdition(editionId: number): Promise<Edition> {
  const { data } = await http.post<Edition>(`/api/admin/editions/${editionId}/close`, {
    confirm: true,
  });
  return data;
}
