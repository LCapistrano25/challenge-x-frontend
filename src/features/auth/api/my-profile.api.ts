import { http } from '@/shared/lib/http';
import type { MyProfile } from '../types';

/** GET /api/me/profile — perfil do aluno logado. */
export async function fetchMyProfile(): Promise<MyProfile> {
  const { data } = await http.get<MyProfile>('/api/me/profile');
  return data;
}

/** PATCH /api/me/profile — só `about` é aceito; texto aparado, até ABOUT_MAX. */
export async function updateMyProfile({ about }: { about: string }): Promise<MyProfile> {
  const { data } = await http.patch<MyProfile>('/api/me/profile', { about: about.trim() });
  return data;
}
