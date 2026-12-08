import type { ReactNode } from 'react';
import { getInitials } from '../Avatar/initials';

/**
 * Ícone de cada curso, decidido pelo nome (os cursos são cadastrados pela administração só
 * com nome, sem imagem). As regras vão da mais específica para a mais geral: "Engenharia de
 * Testes de Software" precisa casar antes de "Software". Desenhos no padrão de icons.tsx:
 * grade 24×24, traço 2, cantos arredondados, cor herdada do texto.
 */
export type CourseGlyphRule = {
  /** Identifica o desenho; único entre as regras. */
  id: string;
  /** Trechos do nome normalizado (minúsculo, sem acento). Basta um casar. */
  match: string[];
  drawing: ReactNode;
};

export type CourseGlyph =
  { kind: 'icon'; id: string; drawing: ReactNode } | { kind: 'monogram'; text: string };

export const COURSE_GLYPHS: CourseGlyphRule[] = [
  {
    id: 'testes',
    match: ['teste'],
    drawing: (
      <>
        <path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3" />
        <path d="M7.5 15h9" />
      </>
    ),
  },
  {
    id: 'software',
    match: ['software'],
    drawing: <path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14" />,
  },
  {
    id: 'computacao',
    match: ['computacao', 'informatica'],
    drawing: (
      <>
        <rect x="7" y="7" width="10" height="10" rx="1.5" />
        <path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4" />
      </>
    ),
  },
  {
    id: 'sistemas',
    match: ['sistemas', 'dados'],
    drawing: (
      <>
        <ellipse cx="12" cy="6" rx="7" ry="3" />
        <path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6" />
        <path d="M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" />
      </>
    ),
  },
  {
    id: 'ambiental',
    match: ['ambiental', 'sanitaria'],
    drawing: <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z" />,
  },
  {
    id: 'agronomia',
    match: ['agronomia', 'agro', 'florestal'],
    drawing: (
      <>
        <path d="M12 21v-9" />
        <path d="M12 12C12 8 9 5 4 5c0 4 3 7 8 7Z" />
        <path d="M12 14c0-3.5 2.5-6 7-6 0 3.5-2.5 6-7 6Z" />
      </>
    ),
  },
  {
    id: 'direito',
    match: ['direito'],
    drawing: (
      <>
        <path d="M12 4v16M8 20h8M5 7h14" />
        <path d="m5 7-3 6a3 3 0 0 0 6 0Z" />
        <path d="m19 7-3 6a3 3 0 0 0 6 0Z" />
      </>
    ),
  },
  {
    id: 'psicologia',
    match: ['psicologia'],
    drawing: (
      <>
        <path d="M12 4v16M9 20h6" />
        <path d="M6 6v3a6 6 0 0 0 12 0V6" />
      </>
    ),
  },
  {
    id: 'arquitetura',
    match: ['arquitetura', 'urbanismo'],
    drawing: (
      <>
        <circle cx="12" cy="5" r="2" />
        <path d="m11 7-5 13M13 7l5 13M8 15h8" />
      </>
    ),
  },
  {
    id: 'administracao',
    match: ['administracao', 'gestao', 'negocios'],
    drawing: (
      <>
        <rect x="3" y="7" width="18" height="13" rx="2" />
        <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18" />
      </>
    ),
  },
  {
    id: 'veterinaria',
    match: ['veterinaria'],
    drawing: (
      <>
        <circle cx="6.5" cy="9.5" r="1.5" />
        <circle cx="10" cy="5.5" r="1.5" />
        <circle cx="14.5" cy="5.5" r="1.5" />
        <circle cx="18" cy="9.5" r="1.5" />
        <path d="M8.5 15.5c1-2 2.2-3.5 3.8-3.5s2.8 1.5 3.7 3.5c.8 1.9-.3 4-2.2 4-.8 0-1-.4-1.5-.4s-.8.4-1.6.4c-1.9 0-3-2.1-2.2-4Z" />
      </>
    ),
  },
  {
    id: 'biomedicina',
    match: ['biomedicina', 'biologia', 'biotecnologia'],
    drawing: (
      <>
        <path d="M8 3c0 4.5 8 4.5 8 9s-8 4.5-8 9" />
        <path d="M16 3c0 4.5-8 4.5-8 9s8 4.5 8 9" />
        <path d="M9.5 6h5M9.5 18h5" />
      </>
    ),
  },
  {
    id: 'farmacia',
    match: ['farmacia'],
    drawing: (
      <>
        <path d="m10.5 20.5 10-10a5 5 0 0 0-7-7l-10 10a5 5 0 0 0 7 7Z" />
        <path d="m8.5 8.5 7 7" />
      </>
    ),
  },
  {
    id: 'ia',
    match: ['inteligencia artificial', 'artificial'],
    drawing: (
      <>
        <circle cx="5" cy="12" r="2" />
        <circle cx="12" cy="12" r="2" />
        <circle cx="19" cy="5" r="2" />
        <circle cx="19" cy="19" r="2" />
        <path d="M7 12h3M13.5 10.5l4-4M13.5 13.5l4 4" />
      </>
    ),
  },
  {
    id: 'terapia-ocupacional',
    match: ['ocupacional'],
    drawing: (
      <>
        <path d="M18 11V6a2 2 0 0 0-4 0v4M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8" />
        <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.3l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15" />
      </>
    ),
  },
  {
    id: 'zootecnia',
    match: ['zootecnia'],
    drawing: (
      <>
        <path d="M6 6 3 4M18 6l3-2" />
        <path d="M6 6h12v7a6 6 0 0 1-12 0Z" />
        <path d="M10 10h.01M14 10h.01M10 16h4" />
      </>
    ),
  },
  {
    id: 'enfermagem',
    match: ['enfermagem'],
    drawing: <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z" />,
  },
  {
    id: 'medicina',
    match: ['medicina'],
    drawing: (
      <>
        <path d="M6 3v6a5 5 0 0 0 10 0V3" />
        <path d="M11 14v2a4 4 0 0 0 8 0v-2" />
        <circle cx="19" cy="12" r="2" />
      </>
    ),
  },
  {
    id: 'civil',
    match: ['civil'],
    drawing: (
      <>
        <path d="M4 21V8l8-5 8 5v13" />
        <path d="M9 21v-6h6v6M3 21h18" />
      </>
    ),
  },
  {
    id: 'eletrica',
    match: ['eletrica', 'eletronica', 'energia'],
    drawing: <path d="M13 3 5 14h6l-1 7 8-11h-6Z" />,
  },
  {
    id: 'educacao-fisica',
    match: ['educacao fisica', 'fisioterapia'],
    drawing: <path d="M3 12h4l3-8 4 16 3-8h4" />,
  },
  {
    id: 'educacao',
    match: ['pedagogia', 'educacao', 'licenciatura', 'letras'],
    drawing: (
      <>
        <path d="M3 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3Z" />
        <path d="M21 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7Z" />
      </>
    ),
  },
  {
    id: 'contabeis',
    match: ['contab', 'economia', 'financ'],
    drawing: (
      <>
        <rect x="5" y="3" width="14" height="18" rx="2" />
        <path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01" />
      </>
    ),
  },
  {
    id: 'design',
    match: ['design'],
    drawing: (
      <>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
      </>
    ),
  },
  {
    id: 'nutricao',
    match: ['nutricao'],
    drawing: (
      <>
        <path d="M12 7c-1-2-5-2.5-6.5.5S5 16 8 19c1.5 1.5 3 1 4 .5 1 .5 2.5 1 4-.5 3-3 4-8.5 2.5-11.5S13 5 12 7Z" />
        <path d="M12 7c0-2 1-3.5 3-4" />
      </>
    ),
  },
  {
    id: 'comunicacao',
    match: ['jornalismo', 'publicidade', 'comunicacao', 'marketing'],
    drawing: (
      <>
        <path d="M3 10v4h3l7 4V6l-7 4Z" />
        <path d="M17 9a4 4 0 0 1 0 6" />
      </>
    ),
  },
];

function normalize(name: string) {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

/** Desenho do curso; sem regra conhecida, um monograma com as iniciais (nunca um ícone genérico). */
export function courseGlyph(name: string): CourseGlyph {
  const key = normalize(name);
  const rule = COURSE_GLYPHS.find((glyph) => glyph.match.some((part) => key.includes(part)));
  if (rule) return { kind: 'icon', id: rule.id, drawing: rule.drawing };
  return { kind: 'monogram', text: getInitials(name) };
}
