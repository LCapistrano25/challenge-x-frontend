// O Vitest roda com css:false; as regras do cartão são conferidas no próprio texto do CSS.
// @ts-expect-error O app não inclui os tipos do Node, e o ?raw de CSS Module vem vazio com css:false.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source: string = readFileSync('src/features/auth/pages/LoginPage.module.css', 'utf8');
const css = source.replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector = '', body = '']) => ({
  selectors: selector.split(/,(?![^(]*\))/).map((part) => part.trim()),
  body,
}));
const namesIn = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map((m) => m[1]);

// O retorno da Microsoft usa .card sem .stage em volta.
describe('cartão do login usado fora da tela de login', () => {
  it('define no próprio .card todas as variáveis noite que o CSS usa', () => {
    const defined = rules
      .filter((rule) => rule.selectors.includes('.card'))
      .flatMap((rule) => namesIn(rule.body, /(--[\w-]*night[\w-]*)\s*:/g));
    const used = namesIn(css, /var\((--[\w-]*night[\w-]*)/g);

    expect(used.length).toBeGreaterThan(0);
    expect([...new Set(used)].filter((name) => !defined.includes(name))).toEqual([]);
  });

  it('não recolore o Alert compartilhado, que tem fundo claro próprio', () => {
    const alertSelectors = rules
      .flatMap((rule) => rule.selectors)
      .filter((selector) => selector.includes("[role='alert']"));

    expect(alertSelectors).toEqual([".card p[role='alert']"]);
  });

  it('clareia o texto do Spinner sobre o cartão escuro', () => {
    const spinner = rules.find((rule) =>
      rule.selectors.includes(".card [role='status'][aria-live]"),
    );

    expect(spinner?.body).toContain('color: var(--on-night-soft)');
  });
});
