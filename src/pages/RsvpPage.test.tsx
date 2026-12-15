import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ApiProvider } from '../lib/api/context';
import { createMockApi, MOCK_EVENT_IDS, MOCK_TOKENS } from '../lib/api/mock';
import { RsvpPage } from './RsvpPage';

function renderRsvp(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ApiProvider api={createMockApi()}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/rsvp.html" element={<RsvpPage />} />
          </Routes>
        </MemoryRouter>
      </ApiProvider>
    </QueryClientProvider>,
  );
}

describe('RSVP states', () => {
  it('shows a loading state', async () => {
    renderRsvp(`/rsvp.html?token=${MOCK_TOKENS.slow}`);
    expect(await screen.findByText(/opening your invitation/i)).toBeInTheDocument();
  });

  it('shows not found without the word undefined', async () => {
    renderRsvp('/rsvp.html?token=00000000-0000-4000-8000-000000000000');
    expect(
      await screen.findByRole('heading', { name: /invitation not found/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/undefined/i)).not.toBeInTheDocument();
  });

  it('shows a service-unreachable state instead of a raw fetch error', async () => {
    renderRsvp(`/rsvp.html?token=${MOCK_TOKENS.offline}`);
    expect(
      await screen.findByRole('heading', { name: /can't reach the service right now/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/failed to fetch/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: /invitation not found/i }),
    ).not.toBeInTheDocument();
  });

  it('does not call a blocked or unconfigured read a missing invitation', async () => {
    renderRsvp(`/rsvp.html?token=${MOCK_TOKENS.denied}`);
    expect(
      await screen.findByRole('heading', { name: /can't reach the service right now/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: /invitation not found/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/\bundefined\b/i)).not.toBeInTheDocument();
  });

  it('shows the service message when Firebase config is missing', async () => {
    renderRsvp(`/rsvp.html?token=${MOCK_TOKENS.config}`);
    expect(
      await screen.findByRole('heading', { name: /can't reach the service right now/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: /invitation not found/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/\bundefined\b/i)).not.toBeInTheDocument();
  });

  it('shows not found for a missing link and a missing walk-in event', async () => {
    const { unmount } = renderRsvp('/rsvp.html');
    expect(
      await screen.findByRole('heading', { name: /invitation not found/i }),
    ).toBeInTheDocument();
    unmount();
    renderRsvp('/rsvp.html?event=00000000-0000-4000-8000-000000000099');
    expect(
      await screen.findByRole('heading', { name: /invitation not found/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/\bundefined\b/i)).not.toBeInTheDocument();
  });

  it('shows an already-responded invitation', async () => {
    renderRsvp(`/rsvp.html?token=${MOCK_TOKENS.accepted}`);
    expect(await screen.findByRole('heading', { name: /you're attending/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /change response/i })).toBeInTheDocument();
  });

  it('submits a token RSVP and shows success', async () => {
    const user = userEvent.setup();
    renderRsvp(`/rsvp.html?token=${MOCK_TOKENS.shabby}`);
    expect(
      await screen.findByRole('heading', { name: /emma's garden shower/i }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /joyfully accepts/i }));
    await user.type(screen.getByLabelText(/your name/i), 'Ada Lovelace');
    await user.type(screen.getByLabelText(/phone number/i), '5551234567');
    const email = screen.getByLabelText(/^email/i);
    await user.clear(email);
    await user.type(email, 'ada@example.com');
    await user.click(screen.getByRole('button', { name: /send response/i }));
    expect(await screen.findByRole('heading', { name: /thank you/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add to calendar/i })).toBeInTheDocument();
  });

  it('throttles a second walk-in RSVP for an hour', async () => {
    localStorage.setItem(`rsvp_submitted_${MOCK_EVENT_IDS.shabby}`, String(Date.now()));
    const user = userEvent.setup();
    renderRsvp(`/rsvp.html?event=${MOCK_EVENT_IDS.shabby}`);
    expect(
      await screen.findByRole('heading', { name: /emma's garden shower/i }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /joyfully accepts/i }));
    await user.type(screen.getByLabelText(/your name/i), 'Walk In');
    await user.type(screen.getByLabelText(/phone number/i), '5551234567');
    await user.type(screen.getByLabelText(/^email/i), 'walk@example.com');
    await user.click(screen.getByRole('button', { name: /send response/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/already submitted a response/i);
  });
});
