import { DEFAULT_CRITERIA } from '@/mocks/fixtures/edition-defaults';
import {
  filledLevels,
  isRubricComplete,
  joinList,
  parseRubric,
  rubricStatusLabel,
  serializeRubric,
} from './rubric';

/** Como a API grava o critério 2 do Quadro 1 em toda edição nova. */
const OFFICIAL = `Insatisfatório (0 a 2,5): Não atendeu à temática proposta.
Regular (2,6 a 5,0): Elaborou o projeto parcialmente.
Bom (5,1 a 7,4): Elaborou o projeto, mas não resultou em ação aplicável.
Excelente (7,5 a 10): O projeto possui aplicação prática.`;

describe('rubrica em texto', () => {
  it('o texto oficial preenche os quatro níveis e fica "Revisada"', () => {
    const rubric = parseRubric(OFFICIAL);
    expect(rubric.description).toBe('');
    expect(filledLevels(rubric)).toBe(4);
    expect(rubric.levels.ADEQUATE).toEqual({
      descriptor: 'Elaborou o projeto, mas não resultou em ação aplicável.',
    });
    expect(rubricStatusLabel(rubric)).toBe('Revisada');
  });

  it('volta ao mesmo texto ao serializar', () => {
    expect(serializeRubric(parseRubric(OFFICIAL))).toBe(OFFICIAL);
  });

  it('formato antigo entra no nível equivalente e é salvo com nome e faixa oficiais', () => {
    const rubric = parseRubric(
      `Insuficiente (0,0): Sem sequência.
Em desenvolvimento (0,3): Ideias dispersas.
Adequado (0,6): Sequência clara.
Excelente (0,8): Síntese clara.`,
    );
    expect(rubric.description).toBe('');
    expect(serializeRubric(rubric)).toBe(
      `Insatisfatório (0 a 2,5): Sem sequência.
Regular (2,6 a 5,0): Ideias dispersas.
Bom (5,1 a 7,4): Sequência clara.
Excelente (7,5 a 10): Síntese clara.`,
    );
  });

  it('linha fora do padrão continua na descrição', () => {
    const rubric = parseRubric(
      'Avalia a originalidade.\nBom (ver anexo): detalhe.\n\nAdequado (0,6): Sequência clara.',
    );
    expect(rubric.description).toBe('Avalia a originalidade.\nBom (ver anexo): detalhe.');
    expect(serializeRubric(rubric)).toBe(
      'Avalia a originalidade.\nBom (ver anexo): detalhe.\n\nBom (5,1 a 7,4): Sequência clara.',
    );
  });

  it('nível repetido (nome antigo e novo) não apaga o primeiro texto', () => {
    const rubric = parseRubric('Adequado (0,6): Primeiro.\nBom (5,1 a 7,4): Segundo.');
    expect(rubric.levels.ADEQUATE).toEqual({ descriptor: 'Primeiro.' });
    expect(rubric.description).toBe('Bom (5,1 a 7,4): Segundo.');
  });

  it('descritor com quebra de linha é gravado em uma linha só', () => {
    expect(
      serializeRubric({ description: '', levels: { ADEQUATE: { descriptor: 'Um.\nDois.' } } }),
    ).toBe('Bom (5,1 a 7,4): Um. Dois.');
  });

  it('salva aos poucos: nível em branco não é gravado e a rubrica fica "A revisar"', () => {
    const rubric = {
      description: '',
      levels: { INSUFFICIENT: { descriptor: 'Não funciona.' }, EXCELLENT: { descriptor: ' ' } },
    };
    expect(isRubricComplete(rubric)).toBe(false);
    expect(serializeRubric(rubric)).toBe('Insatisfatório (0 a 2,5): Não funciona.');
    expect(serializeRubric(parseRubric(null))).toBeNull();
  });

  it('junta listas em português', () => {
    expect(joinList(['A', 'B', 'C'])).toBe('A, B e C');
    expect(joinList(['A', 'B'])).toBe('A e B');
  });
});

describe('rubricas oficiais da edição nova', () => {
  it.each(DEFAULT_CRITERIA)('%s é lida inteira e volta igual', (_, __, text) => {
    const rubric = parseRubric(text);

    expect(rubric.description).toBe('');
    expect(filledLevels(rubric)).toBe(4);
    expect(serializeRubric(rubric)).toBe(text);
  });
});
