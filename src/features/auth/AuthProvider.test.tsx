import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http as mswHttp, HttpResponse } from 'msw';
import { useState } from 'react';
import { server } from '@/mocks/server';
import { http } from '@/shared/lib/http';
import { AuthProvider } from './AuthProvider';
import { useAuth } from './useAuth';

function Area() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  if (!user) return <p>sem sessão</p>;
  return (
    <>
      <button onClick={() => setOpen(true)}>abrir tela</button>
      {open && <Screen />}
    </>
  );
}

function Screen() {
  const data = useQuery({ queryKey: ['tela'], queryFn: () => http.get('/api/tela') });
  return <p>{data.isPending ? 'carregando' : 'pronta'}</p>;
}

describe('AuthProvider', () => {
  it('encerra a sessão na tela quando a API responde 401', async () => {
    server.use(mswHttp.get('*/api/tela', () => new HttpResponse(null, { status: 401 })));
    await http.post('/api/auth/sessions/password', {
      email: 'admin@exemplo.com',
      password: '123456',
    });
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <AuthProvider>
          <Area />
        </AuthProvider>
      </QueryClientProvider>,
    );

    await userEvent.click(await screen.findByRole('button', { name: 'abrir tela' }));

    expect(await screen.findByText('sem sessão')).toBeInTheDocument();
  });
});
