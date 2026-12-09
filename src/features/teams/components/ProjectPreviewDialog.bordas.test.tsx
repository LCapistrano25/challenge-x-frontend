import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { isValidUrl } from '@/shared/lib/url';
import type { TeamProjectSummary } from '../types';
import { ProjectPreviewDialog } from './ProjectPreviewDialog';

const base: TeamProjectSummary = {
  title: 'T',
  summary: 'S',
  objective: 'O',
  challenge: {
    id: 1,
    description: 'D',
    course: { id: 1, name: 'C' },
    sdg: { id: 6, number: 6, title: 'Água' },
  },
  category: null,
  problem: '',
  methodology: '',
  target_audience: '',
  location: '',
  advisor_name: '',
  reference_url: '',
};

async function open(patch: Partial<TeamProjectSummary>) {
  render(<ProjectPreviewDialog teamName="Eq" project={{ ...base, ...patch }} />);
  await userEvent.click(screen.getByRole('button', { name: 'Ver projeto' }));
  return within(await screen.findByRole('dialog'));
}

describe('ProjectPreviewDialog bordas', () => {
  it('valor só com espaços, tab ou quebra de linha não aparece', async () => {
    const dialog = await open({ problem: '   ', location: '\t\n ', reference_url: ' \n' });

    expect(dialog.queryByText('Problema identificado')).not.toBeInTheDocument();
    expect(dialog.queryByText('Local de aplicação')).not.toBeInTheDocument();
    expect(dialog.queryByText('Link de referência')).not.toBeInTheDocument();
  });

  it.each(['  https://exemplo.org/x  ', '\thttps://exemplo.org/x', '\nhttps://exemplo.org/x\n'])(
    'URL com espaços ao redor (%j) vira link com href limpo',
    async (reference_url) => {
      const dialog = await open({ reference_url });

      expect(dialog.getByRole('link')).toHaveAttribute('href', 'https://exemplo.org/x');
    },
  );

  it('HTTP:// em maiúsculas vira link', async () => {
    const dialog = await open({ reference_url: 'HTTP://EXEMPLO.ORG' });

    expect(dialog.getByRole('link')).toBeInTheDocument();
  });

  it.each([
    'ftp://exemplo.org/a',
    'data:text/html,<script>alert(1)</script>',
    'javascript:alert(1)',
    'JAVASCRIPT:alert(1)',
    'JaVaScRiPt:alert(1)',
    '\tjavascript:alert(1)',
    '\njavascript:alert(1)',
    'java\nscript:alert(1)',
    ' javascript:alert(1)',
    'vbscript:x',
    'exemplo.org',
    '//exemplo.org',
    'https://exem plo.org',
    'https://',
  ])('esquema não permitido (%j) fica como texto, sem link', async (reference_url) => {
    const dialog = await open({ reference_url });

    expect(dialog.queryByRole('link')).not.toBeInTheDocument();
    expect(dialog.getByText('Link de referência')).toBeInTheDocument();
    expect(dialog.getByText(reference_url.trim(), { normalizer: (s) => s.trim() })).toBeVisible();
  });

  it('texto com <script> e HTML aparece como texto, sem criar elementos', async () => {
    const html = '<script>window.__xss=1</script><img src=x onerror="window.__xss=1">';
    const dialog = await open({ problem: html, advisor_name: '<b>Ana</b>' });

    expect(dialog.getByText(html)).toBeInTheDocument();
    expect(dialog.getByText('<b>Ana</b>')).toBeInTheDocument();
    expect(screen.getByRole('dialog').querySelector('script, img, b')).toBeNull();
    expect((window as unknown as { __xss?: number }).__xss).toBeUndefined();
  });

  it('texto longo sem espaço fica no diálogo e a regra de quebra está ativa', async () => {
    const longo = 'x'.repeat(5000);
    const dialog = await open({
      problem: longo,
      reference_url: `https://e.org/${'y'.repeat(980)}`,
    });

    expect(dialog.getByText(longo)).toBeInTheDocument();
    expect(dialog.getByRole('link').getAttribute('href')).toHaveLength(994);
  });
});

describe('isValidUrl', () => {
  it.each([
    ['https://exemplo.org', true],
    ['http://exemplo.org/a?b=1#c', true],
    ['HTTPS://EXEMPLO.ORG', true],
    ['ftp://exemplo.org', false],
    ['javascript:alert(1)', false],
    ['data:text/plain,a', false],
    ['', false],
    ['exemplo.org', false],
    ['mailto:a@b.c', false],
    ['file:///etc/passwd', false],
  ])('%j -> %s', (value, esperado) => {
    expect(isValidUrl(value)).toBe(esperado);
  });
});
