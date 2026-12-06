import {
  draftToRubric,
  filledLevels,
  isLevelOverMax,
  isRubricComplete,
  joinList,
  levelText,
  parseRubric,
  rubricToDraft,
  serializeRubric,
  validateRubricDraft,
  validateRubricLevel,
} from './rubric';

const TEXT = `Apresenta problema, solução e resultados.

Insuficiente (0,0): Sem sequência compreensível.
Em desenvolvimento (0,3): Ideias dispersas; conexão parcial.
Adequado (0,6): Sequência clara com pequenas lacunas.
Excelente (0,8): Síntese clara do problema, solução e impacto.`;

describe('rubrica em texto', () => {
  it('lê descrição e níveis', () => {
    const rubric = parseRubric(TEXT);
    expect(rubric.description).toBe('Apresenta problema, solução e resultados.');
    expect(rubric.levels.DEVELOPING).toEqual({
      points: 0.3,
      descriptor: 'Ideias dispersas; conexão parcial.',
    });
    expect(isRubricComplete(rubric)).toBe(true);
    expect(levelText(rubric.levels.EXCELLENT)).toBe(
      '0,8 • Síntese clara do problema, solução e impacto.',
    );
  });

  it('nível acima do máximo do critério deixa a rubrica "A revisar"', () => {
    const rubric = parseRubric(TEXT);
    expect(isRubricComplete(rubric, 0.8)).toBe(true);
    expect(isRubricComplete(rubric, 0.7)).toBe(false);
    expect(isLevelOverMax(rubric.levels.EXCELLENT, 0.7)).toBe(true);
    expect(joinList(['A', 'B', 'C'])).toBe('A, B e C');
    expect(joinList(['A', 'B'])).toBe('A e B');
  });

  it('volta ao mesmo texto ao serializar', () => {
    expect(serializeRubric(parseRubric(TEXT))).toBe(TEXT);
  });

  it('texto livre vira descrição; rubrica incompleta fica "A revisar"', () => {
    const rubric = parseRubric('Avalia o grau de originalidade da solução...');
    expect(rubric).toEqual({
      description: 'Avalia o grau de originalidade da solução...',
      levels: {},
    });
    expect(isRubricComplete(rubric)).toBe(false);
    expect(levelText(undefined)).toBe('Não definido');
    expect(serializeRubric({ description: '', levels: {} })).toBeNull();
  });
});

describe('validateRubricLevel', () => {
  const rubric = parseRubric(TEXT);

  it('respeita o intervalo de 0 ao máximo do critério', () => {
    expect(
      validateRubricLevel(rubric, 'EXCELLENT', { points: '0,9', descriptor: 'x' }, 0.8).points,
    ).toBe('Use um valor de 0,0 a 0,8.');
    expect(
      validateRubricLevel(rubric, 'EXCELLENT', { points: '0,8', descriptor: 'x' }, 0.8),
    ).toEqual({});
  });

  it('mantém a ordem dos níveis e exige descritor', () => {
    const errors = validateRubricLevel(rubric, 'ADEQUATE', { points: '0,2', descriptor: ' ' }, 0.8);
    expect(errors.points).toBe('Não pode ser menor que o nível Em desenvolvimento (0,3).');
    expect(errors.descriptor).toBe('Descreva o desempenho esperado no nível.');
  });
});

describe('rubrica inteira de uma vez', () => {
  const empty = { points: '', descriptor: '' };

  it('salva aos poucos: nível em branco não é validado nem gravado', () => {
    const draft = {
      INSUFFICIENT: { points: '2', descriptor: 'Não funciona.' },
      DEVELOPING: { points: '5', descriptor: 'Funciona em parte.' },
      ADEQUATE: empty,
      EXCELLENT: empty,
    };
    expect(validateRubricDraft(draft, 10)).toEqual({});
    const rubric = draftToRubric('Avalia a viabilidade.', draft);
    expect(filledLevels(rubric)).toBe(2);
    expect(serializeRubric(rubric)).toBe(
      'Avalia a viabilidade.\n\nInsuficiente (2,0): Não funciona.\nEm desenvolvimento (5,0): Funciona em parte.',
    );
  });

  it('acusa nível pela metade, acima do peso ou fora de ordem', () => {
    const errors = validateRubricDraft(
      {
        INSUFFICIENT: { points: '6', descriptor: 'x' },
        DEVELOPING: { points: '5', descriptor: 'y' },
        ADEQUATE: { points: '', descriptor: 'z' },
        EXCELLENT: { points: '11', descriptor: 'w' },
      },
      10,
    );
    expect(errors.INSUFFICIENT?.points).toBe(
      'Não pode ser maior que o nível Em desenvolvimento (5,0).',
    );
    expect(errors.ADEQUATE?.points).toBe('Informe a pontuação do nível.');
    expect(errors.EXCELLENT?.points).toBe('Use um valor de 0,0 a 10,0.');
  });

  it('rascunho parte do que está salvo', () => {
    expect(rubricToDraft(parseRubric(TEXT)).DEVELOPING).toEqual({
      points: '0,3',
      descriptor: 'Ideias dispersas; conexão parcial.',
    });
  });
});
