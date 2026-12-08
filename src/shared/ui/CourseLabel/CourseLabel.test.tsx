import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import { CourseLabel } from './CourseLabel';
import { COURSE_GLYPHS, courseGlyph } from './courseGlyph';

function iconOf(container: HTMLElement) {
  return container.querySelector('svg');
}

describe('CourseLabel', () => {
  it('mostra o nome do curso como texto, com o ícone ao lado', () => {
    const { container } = render(<CourseLabel name="Engenharia de Software" />);

    expect(screen.getByText('Engenharia de Software')).toBeInTheDocument();
    expect(iconOf(container)).toHaveAttribute('data-course-icon', 'software');
  });

  it('o ícone é decorativo: o nome ao lado já é o nome acessível', () => {
    const { container } = render(<CourseLabel name="Direito" />);

    expect(iconOf(container)).toHaveAttribute('aria-hidden', 'true');
    expect(iconOf(container)).toHaveAttribute('focusable', 'false');
  });

  it('não tem controle nenhum: só identificação visual', () => {
    const { container } = render(<CourseLabel name="Agronomia" />);

    expect(container.querySelector('button, a, input, [tabindex]')).toBeNull();
  });
});

describe('courseGlyph', () => {
  it.each([
    ['Engenharia de Software', 'software'],
    ['Engenharia de Testes de Software', 'testes'],
    ['Ciência da Computação', 'computacao'],
    ['Sistemas de Informação', 'sistemas'],
    ['Agronomia', 'agronomia'],
    ['Engenharia Ambiental', 'ambiental'],
    ['Direito', 'direito'],
    ['Psicologia', 'psicologia'],
    ['Arquitetura e Urbanismo', 'arquitetura'],
    ['Administração', 'administracao'],
    ['Enfermagem', 'enfermagem'],
    ['Medicina', 'medicina'],
    ['Biomedicina', 'biomedicina'],
    ['Medicina Veterinária', 'veterinaria'],
    ['Farmácia', 'farmacia'],
    ['Inteligência Artificial', 'ia'],
    ['Terapia Ocupacional', 'terapia-ocupacional'],
    ['Zootecnia', 'zootecnia'],
    ['Engenharia Civil', 'civil'],
    ['Engenharia Elétrica', 'eletrica'],
    ['Pedagogia', 'educacao'],
    ['Educação Física', 'educacao-fisica'],
    ['Ciências Contábeis', 'contabeis'],
    ['Design Gráfico', 'design'],
    ['Nutrição', 'nutricao'],
    ['Jornalismo', 'comunicacao'],
  ])('%s → %s', (name, id) => {
    expect(courseGlyph(name)).toMatchObject({ kind: 'icon', id });
  });

  it('os 15 cursos cadastrados hoje têm, cada um, um ícone próprio', () => {
    const cadastrados = [
      'Administração',
      'Agronomia',
      'Arquitetura e Urbanismo',
      'Biomedicina',
      'Ciências Contábeis',
      'Direito',
      'Enfermagem',
      'Engenharia Civil',
      'Engenharia de Software',
      'Farmácia',
      'Inteligência Artificial',
      'Medicina Veterinária',
      'Psicologia',
      'Terapia Ocupacional',
      'Zootecnia',
    ];
    const glyphs = cadastrados.map(courseGlyph);

    expect(glyphs.every((glyph) => glyph.kind === 'icon')).toBe(true);
    expect(new Set(glyphs.map((glyph) => (glyph.kind === 'icon' ? glyph.id : ''))).size).toBe(15);
  });

  it('ignora acentos e caixa ao reconhecer o curso', () => {
    expect(courseGlyph('  SISTEMAS DE INFORMACAO ')).toMatchObject({ id: 'sistemas' });
  });

  it('cada curso conhecido tem um desenho próprio (nenhum ícone repetido)', () => {
    const drawings = COURSE_GLYPHS.map((glyph) => glyph.id);
    expect(new Set(drawings).size).toBe(drawings.length);
  });

  it('curso sem ícone próprio ganha um monograma com as iniciais, não um ícone genérico', () => {
    expect(courseGlyph('Relações Internacionais')).toEqual({ kind: 'monogram', text: 'RI' });
    expect(courseGlyph('Gastronomia')).toEqual({ kind: 'monogram', text: 'GA' });
  });

  it('o monograma aparece desenhado ao lado do nome', () => {
    const { container } = render(<CourseLabel name="Relações Internacionais" />);

    expect(iconOf(container)).toHaveAttribute('data-course-icon', 'monogram');
    expect(iconOf(container)).toHaveTextContent('RI');
  });
});
