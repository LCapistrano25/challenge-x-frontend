import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderPage } from '@/test/render-page';
import { SupportTicketsPage } from './SupportTicketsPage';

describe('SupportTicketsPage', () => {
  it('atende um chamado: exige resposta ao encerrar e salva situação e resposta', async () => {
    const user = userEvent.setup();
    renderPage(<SupportTicketsPage />, '/admin/chamados');

    const row = within((await screen.findByText('Matrícula incorreta')).closest('tr')!);
    expect(row.getByText('Aberto')).toBeInTheDocument();
    await user.click(row.getByRole('button', { name: 'Atender Matrícula incorreta' }));

    const dialog = within(await screen.findByRole('dialog', { name: 'Matrícula incorreta' }));
    expect(
      await dialog.findByText('Minha matrícula aparece com um dígito errado.'),
    ).toBeInTheDocument();

    // Rótulo da visão da organização (o aluno vê "Aguardando você").
    expect(dialog.getByRole('option', { name: 'Aguardando solicitante' })).toBeInTheDocument();
    await user.selectOptions(dialog.getByLabelText('Situação'), 'CLOSED');
    await user.click(dialog.getByRole('button', { name: 'Salvar atendimento' }));
    expect(dialog.getByText('Informe a resposta ao encerrar o chamado.')).toBeInTheDocument();

    await user.selectOptions(dialog.getByLabelText('Situação'), 'RESOLVED');
    await user.type(dialog.getByLabelText('Resposta ao solicitante'), 'Matrícula corrigida.');
    expect(dialog.queryByText('Informe a resposta ao encerrar o chamado.')).not.toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Salvar atendimento' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await row.findByText('Resolvido')).toBeInTheDocument();
  });
});
