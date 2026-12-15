import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ApiProvider } from '../lib/api/context';
import { createMockApi, MOCK_HOST, MOCK_OFFLINE_KEY } from '../lib/api/mock';
import { AuthProvider } from './AuthProvider';
import { RequireAuth } from './RequireAuth';

function renderAt(path: string, api = createMockApi({ seed: true })) {
  return render(
    <ApiProvider api={api}>
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/login" element={<div>Login page</div>} />
            <Route
              path="/dashboard"
              element={
                <RequireAuth>
                  <div>Secret dashboard</div>
                </RequireAuth>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </ApiProvider>,
  );
}

describe('RequireAuth', () => {
  it('sends a signed-out visitor to login', async () => {
    renderAt('/dashboard');
    expect(await screen.findByText('Login page')).toBeInTheDocument();
  });

  it('shows the page when a session exists', async () => {
    const api = createMockApi();
    await api.auth.signIn(MOCK_HOST.email, MOCK_HOST.password);
    renderAt('/dashboard', api);
    expect(await screen.findByText('Secret dashboard')).toBeInTheDocument();
  });

  it('shows the unreachable state when the session cannot be read', async () => {
    sessionStorage.setItem(MOCK_OFFLINE_KEY, '1');
    renderAt('/dashboard');
    expect(
      await screen.findByRole('heading', { name: /can't reach the service/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Login page')).not.toBeInTheDocument();
  });
});
