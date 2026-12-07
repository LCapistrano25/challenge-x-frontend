import { render, screen, within } from '@testing-library/react';
import type { DeliverableItem } from '../types';
import { StructuredContent } from './StructuredContent';

/** O conteúdo vem parcial de propósito: blocos podem faltar. */
const item = (type: DeliverableItem['type'], content: object | null) => ({
  id: 1,
  field_id: 2,
  type,
  link: null,
  file_url: null,
  file_name: null,
  size_bytes: null,
  content: content as DeliverableItem['content'],
});

describe('StructuredContent', () => {
  it('mostra os seis blocos do Canvas, marcando o que ficou vazio', () => {
    render(
      <StructuredContent
        item={item('CANVAS', {
          value_propositions: 'Regularizar terrenos.',
          target_audience: 'Moradores',
          channels_relationships: '  ',
        })}
      />,
    );

    const canvas = screen.getByRole('region', { name: 'Business Model Canvas' });
    const blocks = within(canvas).getAllByRole('listitem');
    expect(blocks).toHaveLength(6);
    expect(blocks[0]).toHaveTextContent('Proposta de valorRegularizar terrenos.');
    expect(blocks[1]).toHaveTextContent('Público-alvoMoradores');
    expect(blocks[2]).toHaveTextContent('Canais e relacionamentoNão preenchido.');
  });

  it('entrega antiga de nove blocos continua no formato antigo', () => {
    render(
      <StructuredContent
        item={item('CANVAS', { value_propositions: 'Regularizar terrenos.', channels: '  ' })}
      />,
    );

    const canvas = screen.getByRole('region', { name: 'Business Model Canvas' });
    const blocks = within(canvas).getAllByRole('listitem');
    expect(blocks).toHaveLength(9);
    expect(blocks[1]).toHaveTextContent('Proposta de valorRegularizar terrenos.');
    expect(blocks[2]).toHaveTextContent('CanaisNão preenchido.');
  });

  it('mostra os quatro quadrantes da SWOT, com o nome do campo como título', () => {
    render(
      <StructuredContent
        label="Diagnóstico"
        item={item('SWOT', { strengths: ['Equipe diversa', 'Parceria local'] })}
      />,
    );

    const swot = screen.getByRole('region', { name: 'Diagnóstico' });
    for (const title of ['Forças', 'Fraquezas', 'Oportunidades', 'Ameaças']) {
      expect(within(swot).getByRole('heading', { name: title })).toBeInTheDocument();
    }
    expect(within(swot).getByText('Parceria local')).toBeInTheDocument();
    expect(within(swot).getAllByText('Não preenchido.')).toHaveLength(3);
  });

  it('não mostra nada para outros tipos ou sem conteúdo', () => {
    const { container } = render(
      <>
        <StructuredContent item={item('LINK', null)} />
        <StructuredContent item={item('CANVAS', null)} />
      </>,
    );

    expect(container).toBeEmptyDOMElement();
  });
});

describe('StructuredContent — texto', () => {
  it('mostra o texto entregue no campo TEXT (#399)', () => {
    render(
      <StructuredContent
        item={{ ...item('TEXT' as DeliverableItem['type'], null), text: 'Nossa ideia é...' }}
        label="Resumo da ideia"
      />,
    );
    expect(screen.getByRole('heading', { name: 'Resumo da ideia' })).toBeInTheDocument();
    expect(screen.getByText('Nossa ideia é...')).toBeInTheDocument();
  });
});
