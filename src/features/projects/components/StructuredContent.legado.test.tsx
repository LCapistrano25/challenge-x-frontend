import { render, screen, within } from '@testing-library/react';
import { LEGACY_CANVAS_BLOCKS } from '../lib/canvas';
import type { DeliverableItem } from '../types';
import { StructuredContent } from './StructuredContent';

const canvas = (content: object) =>
  ({
    id: 1,
    field_id: 2,
    type: 'CANVAS',
    link: null,
    file_url: null,
    file_name: null,
    size_bytes: null,
    content,
  }) as DeliverableItem;

describe('StructuredContent — canvas antigo de 9 blocos, bordas', () => {
  it('mostra os 9 blocos com o texto de cada um, na ordem de leitura', () => {
    const content = Object.fromEntries(
      LEGACY_CANVAS_BLOCKS.map(({ key }) => [key, `Texto ${key}`]),
    );
    render(<StructuredContent item={canvas(content)} />);

    const blocks = within(
      screen.getByRole('region', { name: 'Business Model Canvas' }),
    ).getAllByRole('listitem');
    expect(blocks).toHaveLength(9);
    LEGACY_CANVAS_BLOCKS.forEach(({ key, label }, index) =>
      expect(blocks[index]).toHaveTextContent(`${label}Texto ${key}`),
    );
  });

  it('texto com marcação aparece como texto, sem virar HTML, e o limite de 5000 caracteres cabe', () => {
    const longo = 'a'.repeat(5000);
    render(
      <StructuredContent
        item={canvas({
          customer_segments: '<img src=x onerror=alert(1)><b>negrito</b>',
          value_propositions: longo,
          channels: '',
        })}
      />,
    );

    const region = screen.getByRole('region', { name: 'Business Model Canvas' });
    expect(region.querySelector('img, b')).toBeNull();
    expect(screen.getByText('<img src=x onerror=alert(1)><b>negrito</b>')).toBeInTheDocument();
    expect(screen.getByText(longo)).toBeInTheDocument();
    expect(within(region).getAllByText('Não preenchido.')).toHaveLength(7);
  });

  it('canvas sem conteúdo algum mostra os 6 blocos vazios, sem quebrar', () => {
    render(<StructuredContent item={canvas({})} />);
    const region = screen.getByRole('region', { name: 'Business Model Canvas' });
    expect(within(region).getAllByRole('listitem')).toHaveLength(6);
    expect(within(region).getAllByText('Não preenchido.')).toHaveLength(6);
  });
});
