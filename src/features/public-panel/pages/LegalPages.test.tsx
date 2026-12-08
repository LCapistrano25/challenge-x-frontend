import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { routes } from '@/app/router/routes';
import { AuthProvider, simulateMicrosoftLogin } from '@/features/auth';
import styles from '../components/LegalDocumentBody.module.css';
import { PRIVACY_POLICY } from '../content/privacy-policy';
import { TERMS_OF_USE } from '../content/terms-of-use';
import type { LegalDocument } from '../types';

/**
 * Classe do CSS Module (o tipo admite undefined). Com `css: false` no Vitest, qualquer chave
 * vira nome de classe: o teste confere a classe aplicada, não a regra no CSS.
 */
function cssClass(name: string) {
  const className = styles[name];
  if (!className) throw new Error(`classe .${name} ausente em LegalDocumentBody.module.css`);
  return className;
}

function renderRoute(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return router;
}

const TITULARES_URL =
  'https://titulares.becompliance.com/?client=df7dd655-de09-40e6-ac96-7064093c13cd&form=8aa1f500-922e-4081-8c5b-18be151e9282';

describe('páginas legais públicas', () => {
  it('publica os Termos de Uso em /termos, sem login', async () => {
    renderRoute('/termos');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Termos de Uso' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'DX-TERM-001 | Versão 1.0 | Submetida à aprovação da Reitoria em dezembro de 2026',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: '1. Definições' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: '25. Contatos' })).toBeInTheDocument();

    const profiles = screen.getByRole('table', { name: '4. Perfis de acesso' });
    expect(within(profiles).getByRole('columnheader', { name: 'Perfil' })).toHaveAttribute(
      'scope',
      'col',
    );
    expect(within(profiles).getByRole('cell', { name: 'Avaliador Externo' })).toBeInTheDocument();

    expect(
      screen.getByText('Cada acadêmico participa de uma única equipe por edição.').tagName,
    ).toBe('LI');
    expect(screen.getByRole('link', { name: TITULARES_URL })).toHaveAttribute(
      'href',
      TITULARES_URL,
    );
    expect(screen.queryByText(/Registro de aprovação/)).not.toBeInTheDocument();
    expect(screen.queryByText(/em construção/i)).not.toBeInTheDocument();
  });

  it('publica a Política de Privacidade em /privacidade, sem login', async () => {
    renderRoute('/privacidade');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Política de Privacidade' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'DX-PRIV-001 | Versão 1.0 | Submetida à aprovação da Reitoria em dezembro de 2026',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: '14. Cookies' })).toBeInTheDocument();

    const retention = screen.getByRole('table', { name: '9. Retenção e eliminação' });
    expect(
      within(retention).getByRole('columnheader', { name: 'Prazo de conservação' }),
    ).toBeInTheDocument();
    expect(
      within(retention).getByRole('cell', { name: 'Cópias de segurança' }),
    ).toBeInTheDocument();

    // Destaque em negrito no início do item, como no documento.
    expect(screen.getByText('Dentro da Instituição:').tagName).toBe('STRONG');
    expect(
      screen.getByRole('link', {
        name: 'https://to.catolica.edu.br/portal/conheca/institucional/documentos-institucionais/protecao-de-dados-pessoais-ubec/',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Registro de aprovação/)).not.toBeInTheDocument();
    expect(screen.queryByText(/em construção/i)).not.toBeInTheDocument();
  });
});

/** Texto que cada documento deve mostrar, na ordem: versão, títulos, parágrafos, itens e células. */
function expectedTexts(document: LegalDocument) {
  const texts = [document.meta];
  for (const section of document.sections) {
    texts.push(section.title);
    for (const block of section.blocks) {
      if (typeof block === 'string') texts.push(block);
      else if ('list' in block)
        texts.push(...block.list.map((i) => (typeof i === 'string' ? i : `${i.lead} ${i.text}`)));
      else texts.push(...block.table.head, ...block.table.rows.flat());
    }
  }
  return texts;
}

const TERMS_PAGE = {
  path: '/termos',
  document: TERMS_OF_USE,
  hrefs: ['https://to.catolica.edu.br', 'https://to.catolica.edu.br', TITULARES_URL],
};
const PRIVACY_PAGE = {
  path: '/privacidade',
  document: PRIVACY_POLICY,
  hrefs: [
    TITULARES_URL,
    TITULARES_URL,
    'https://to.catolica.edu.br/portal/conheca/institucional/documentos-institucionais/protecao-de-dados-pessoais-ubec/',
  ],
};
const LEGAL_PAGES = [TERMS_PAGE, PRIVACY_PAGE];

describe.each(LEGAL_PAGES)('$path: texto e links', ({ path, document, hrefs }) => {
  it('mostra todo o texto dos dados, na ordem, sem perder pedaço em volta dos links', async () => {
    renderRoute(path);
    const article = await screen.findByRole('article');

    const shown = [...article.querySelectorAll('p, h2, li, th, td')].map((el) => el.textContent);
    expect(shown).toEqual(expectedTexts(document));
  });

  it('cada URL vira link com o próprio texto no href; nova aba exige rel noopener noreferrer', async () => {
    renderRoute(path);
    const links = within(await screen.findByRole('article')).getAllByRole('link');

    expect(links.map((link) => link.getAttribute('href'))).toEqual(hrefs);
    for (const link of links) {
      expect(link).toHaveAttribute('href', link.textContent);
      if (link.getAttribute('target') === '_blank') {
        expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      }
      expect(link).toHaveClass(cssClass('link'));
    }
  });

  it('só as tabelas de 2 colunas se ajustam à largura; as maiores rolam no container', async () => {
    renderRoute(path);
    const tables = within(await screen.findByRole('article')).getAllByRole('table');

    for (const table of tables) {
      const columns = within(table).getAllByRole('columnheader').length;
      const wrap = table.parentElement;
      if (columns === 2) expect(wrap).toHaveClass(cssClass('fit'));
      else expect(wrap).not.toHaveClass(cssClass('fit'));
    }
  });
});

it('a Política tem a tabela de 3 colunas (perfis), que não recebe o ajuste', async () => {
  renderRoute('/privacidade');
  const profiles = await screen.findByRole('table', { name: '3. Perfis e limites de acesso' });

  expect(within(profiles).getAllByRole('columnheader')).toHaveLength(3);
  expect(profiles.parentElement).not.toHaveClass(cssClass('fit'));
});

describe('páginas legais com sessão', () => {
  it.each(LEGAL_PAGES)(
    'aluno logado em $path: o h1 vem do cabeçalho do perfil, sem h1 duplicado',
    async ({ path, document }) => {
      await simulateMicrosoftLogin('participante@exemplo.com');
      renderRoute(path);

      expect(await screen.findByRole('article')).toBeInTheDocument();
      const banner = screen.getByRole('banner');
      expect(
        await within(banner).findByRole('heading', { level: 1, name: document.title }),
      ).toBeInTheDocument();
      expect(within(banner).getByText(document.subtitle)).toBeInTheDocument();
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      // Sem a faixa de abertura do visitante.
      expect(screen.queryByText('Documentos')).not.toBeInTheDocument();
    },
  );

  // A tela de aceite e o primeiro acesso abrem /termos e /privacidade em nova aba, na mesma
  // sessão: a rota pública não pode mandar quem tem pendência de volta para essas telas.
  it.each([
    { email: 'aceite.pendente@exemplo.com', from: '/aceite', heading: 'Aceite os termos' },
    { email: 'novo.aluno@exemplo.com', from: '/cadastro', heading: 'Preencher dados' },
  ])('com pendência ($from), abre os dois textos pelos links da tela', async (pending) => {
    await simulateMicrosoftLogin(pending.email);
    const router = renderRoute(pending.from);

    expect(await screen.findByRole('heading', { name: pending.heading })).toBeInTheDocument();
    for (const [name, page] of [
      ['Termos de uso', TERMS_PAGE],
      ['Política de privacidade', PRIVACY_PAGE],
    ] as const) {
      const link = await screen.findByRole('link', { name });
      expect(link).toHaveAttribute('href', page.path);
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');

      await act(() => router.navigate(page.path));
      expect(
        await screen.findByRole('heading', { level: 1, name: page.document.title }),
      ).toBeInTheDocument();
      expect(await screen.findByRole('article')).toBeInTheDocument();
      expect(router.state.location.pathname).toBe(page.path);

      await act(() => router.navigate(pending.from));
      expect(await screen.findByRole('heading', { name: pending.heading })).toBeInTheDocument();
    }
  });
});
