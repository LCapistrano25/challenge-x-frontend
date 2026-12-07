export const ROLES = ['STUDENT', 'TEACHER', 'EXTERNAL_EVALUATOR', 'ADMIN'] as const;

export type Role = (typeof ROLES)[number];

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  /**
   * `profile_completed` do SessionResponse (login por senha, Microsoft e `GET /api/auth/me`, #368):
   * `false` até aluno ou professor concluir o primeiro acesso. Opcional só por causa do mock.
   */
  profileComplete?: boolean;
  /** `terms_version` da sessão: versão atual dos Termos e da Privacidade (#418). */
  termsVersion?: string;
  /** `terms_pending`: aluno ou professor com perfil e sem aceite da versão atual. */
  termsPending?: boolean;
};

export type LoginInput = { email: string; password: string };

/** Curso do catálogo mantido pela administração. */
/** Curso do catálogo mantido pela administração (`PublicCourse`). `termCount`: 8 ou 10 períodos. */
export type Course = { id: string; name: string; termCount: number };

/** Dados que o aluno informa no primeiro acesso. */
export type StudentProfileInput = {
  role: 'STUDENT';
  courseId: string;
  registration: string;
  period: number;
  acceptedTerms: true;
};

/** Dados que o professor informa no primeiro acesso. */
export type TeacherProfileInput = {
  role: 'TEACHER';
  courseIds: string[];
  acceptedTerms: true;
};

export type CompleteProfileInput = StudentProfileInput | TeacherProfileInput;

/** Limite de `MyProfile.about` (contrato: maxLength 500). */
export const ABOUT_MAX = 500;

/** MyProfile — GET /api/me/profile. Só `about` é editável. */
export type MyProfile = {
  name: string;
  email: string;
  registration_number: string;
  course: { id: number; name: string };
  term: number;
  about: string;
};
