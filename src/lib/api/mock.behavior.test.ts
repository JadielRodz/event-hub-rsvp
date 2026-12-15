import { EMAIL_SEND_GAP_MS } from './email';
import { createMockApi } from './mock';

describe('mock email sending', () => {
  it('keeps a 200ms gap constant and reports per-recipient failures', async () => {
    expect(EMAIL_SEND_GAP_MS).toBe(200);
    const api = createMockApi({ seed: false });
    await api.auth.signUp('host@example.com', 'secret1', 'Host');
    const created = await api.events.create({
      title: 'Dinner',
      description: null,
      event_date: '2026-08-01T18:00',
      location: null,
      template: 'shabby-chic',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const good = await api.invitations.createSingle(created.data.id, 'a@example.com');
    const bad = await api.invitations.createSingle(created.data.id, 'bounce@example.com');
    const missing = await api.invitations.createSingle(created.data.id, null);
    expect(good.ok && bad.ok && missing.ok).toBe(true);
    if (!good.ok || !bad.ok || !missing.ok) return;
    const results = await api.email.sendBulk([good.data, bad.data, missing.data], created.data);
    expect(results.success).toBe(1);
    expect(results.failed).toBe(2);
    expect(results.errors.map((item) => item.error)).toEqual([
      'Mailbox rejected the message',
      'No email address',
    ]);
  });

  it('rejects a short phone without saving the RSVP', async () => {
    const api = createMockApi();
    const result = await api.guest.respondToInvitation('11111111-1111-4111-8111-111111111111', {
      name: 'Ada',
      phone: '123',
      email: 'ada@example.com',
      attending: true,
      guest_count: 2,
      message: null,
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe('validation');
  });
});
