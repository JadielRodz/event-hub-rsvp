import { toLocalISOString } from '../dates';
import { fail, networkMessage, ok, type ApiResult } from '../result';
import type { AuthApi } from './auth';
import type { EmailApi } from './email';
import type { EventsApi } from './events';
import { validateRsvpInput, type GuestApi } from './guest';
import {
  getStatusDisplay,
  pendingIncludingOpened,
  tallyStats,
  type InvitationsApi,
} from './invitations';
import type { StorageApi } from './storage';
import type {
  AuthSession,
  EventRecord,
  Invitation,
  InvitationWithEvent,
  SessionUser,
} from './types';
import type { DataApi } from './index';

export const MOCK_OFFLINE_KEY = 'synathrozo.mock.offline';
export const MOCK_SESSION_KEY = 'synathrozo.mock.user';
const MOCK_STORE_KEY = 'synathrozo.mock.store';

export const MOCK_HOST = {
  id: '11111111-1111-4111-8111-000000000001',
  email: 'host@synathrozo.test',
  password: 'password123',
  fullName: 'Demo Host',
};

export const MOCK_EVENT_IDS = {
  shabby: 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001',
  modern: 'aaaaaaaa-aaaa-4aaa-8aaa-000000000002',
  garden: 'aaaaaaaa-aaaa-4aaa-8aaa-000000000003',
  classic: 'aaaaaaaa-aaaa-4aaa-8aaa-000000000004',
  custom: 'aaaaaaaa-aaaa-4aaa-8aaa-000000000005',
  past: 'aaaaaaaa-aaaa-4aaa-8aaa-000000000006',
  empty: 'aaaaaaaa-aaaa-4aaa-8aaa-000000000007',
} as const;

export const MOCK_TOKENS = {
  shabby: '11111111-1111-4111-8111-111111111111',
  modern: '22222222-2222-4222-8222-222222222222',
  garden: '33333333-3333-4333-8333-333333333333',
  classic: '44444444-4444-4444-8444-444444444444',
  custom: '55555555-5555-4555-8555-555555555555',
  accepted: '66666666-6666-4666-8666-666666666666',
  declined: '77777777-7777-4777-8777-777777777777',
  offline: '99999999-9999-4999-8999-999999999999',
  slow: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  denied: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  config: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
} as const;

interface MockUser extends SessionUser {
  password: string;
}

function daysFromNow(days: number, hour: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return toLocalISOString(date);
}

function stamp(offsetMs: number): string {
  return new Date(Date.now() - offsetMs).toISOString();
}

function isForcedOffline(): boolean {
  try {
    return sessionStorage.getItem(MOCK_OFFLINE_KEY) === '1';
  } catch {
    return false;
  }
}

function offline<T>(): ApiResult<T> | null {
  if (!isForcedOffline()) return null;
  return fail('network', networkMessage());
}

function readStoredUserId(): string | null {
  try {
    return localStorage.getItem(MOCK_SESSION_KEY);
  } catch {
    return null;
  }
}

function writeStoredUserId(id: string | null): void {
  try {
    if (id) localStorage.setItem(MOCK_SESSION_KEY, id);
    else localStorage.removeItem(MOCK_SESSION_KEY);
  } catch {
    // Ignore quota / private-mode failures in the mock.
  }
}

function blankInvitation(
  partial: Partial<Invitation> & Pick<Invitation, 'id' | 'event_id' | 'token'>,
): Invitation {
  return {
    email: null,
    phone: null,
    name: null,
    status: 'pending',
    guest_count: 1,
    message: null,
    sent_at: null,
    opened_at: null,
    responded_at: null,
    created_at: stamp(0),
    ...partial,
  };
}

function seedEvents(): EventRecord[] {
  const base = {
    user_id: MOCK_HOST.id,
    description: null as string | null,
    location: null as string | null,
    template: 'shabby-chic',
    custom_image_url: null as string | null,
    registry_links: null as EventRecord['registry_links'],
    special_message: null as string | null,
    created_at: stamp(86_400_000),
    updated_at: stamp(86_400_000),
  };
  return [
    {
      ...base,
      id: MOCK_EVENT_IDS.shabby,
      title: "Emma's Garden Shower",
      description: 'Join us for tea, flowers, and a little celebration in the garden.',
      event_date: daysFromNow(21, 14),
      location: 'Rose House, 18 Garden Lane',
      template: 'shabby-chic',
      registry_links: [{ name: 'Amazon', url: 'https://www.amazon.com/' }],
      special_message: 'Gift opening at 3:00 PM. Cake at 4:00 PM.',
    },
    {
      ...base,
      id: MOCK_EVENT_IDS.modern,
      title: 'Midnight Gala',
      description: 'A black-and-gold evening with a late supper.',
      event_date: daysFromNow(40, 20),
      location: 'The Atrium',
      template: 'modern-dark',
    },
    {
      ...base,
      id: MOCK_EVENT_IDS.garden,
      title: 'Spring Picnic',
      description: 'Blankets, lemonade, and a long afternoon outside.',
      event_date: daysFromNow(14, 12),
      location: 'Riverside Meadow',
      template: 'garden-party',
    },
    {
      ...base,
      id: MOCK_EVENT_IDS.classic,
      title: 'Winter Formal',
      description: 'Dinner and dancing. Black tie optional.',
      event_date: daysFromNow(60, 18),
      location: 'Grand Ballroom',
      template: 'classic-formal',
    },
    {
      ...base,
      id: MOCK_EVENT_IDS.custom,
      title: 'Photo Booth Party',
      description: 'Come as you are. The invitation is the photo.',
      event_date: daysFromNow(10, 16),
      location: 'Studio 4',
      template: 'custom',
      custom_image_url: '/invitetemplates/il_fullxfull.7492570730_36bf.jpg.webp',
    },
    {
      ...base,
      id: MOCK_EVENT_IDS.past,
      title: 'Last Month’s Brunch',
      description: 'This one already happened.',
      event_date: daysFromNow(-20, 11),
      location: 'Cafe Lumen',
      template: 'shabby-chic',
    },
    {
      ...base,
      id: MOCK_EVENT_IDS.empty,
      title: 'Quiet Dinner',
      description: 'No guests yet.',
      event_date: daysFromNow(7, 19),
      location: 'Home',
      template: 'garden-party',
    },
  ];
}

function seedInvitations(): Invitation[] {
  return [
    blankInvitation({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-000000000001',
      event_id: MOCK_EVENT_IDS.shabby,
      token: MOCK_TOKENS.shabby,
      email: 'ava@example.com',
      created_at: stamp(3_600_000),
    }),
    blankInvitation({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-000000000002',
      event_id: MOCK_EVENT_IDS.shabby,
      token: MOCK_TOKENS.accepted,
      email: 'jordan@example.com',
      name: 'Jordan Lee',
      phone: '5551234567',
      status: 'accepted',
      guest_count: 3,
      responded_at: stamp(1_800_000),
      sent_at: stamp(7_200_000),
      created_at: stamp(7_200_000),
    }),
    blankInvitation({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-000000000003',
      event_id: MOCK_EVENT_IDS.shabby,
      token: MOCK_TOKENS.declined,
      email: 'casey@example.com',
      name: 'Casey Kim',
      phone: '5559876543',
      status: 'declined',
      guest_count: 0,
      responded_at: stamp(900_000),
      created_at: stamp(5_000_000),
    }),
    blankInvitation({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-000000000004',
      event_id: MOCK_EVENT_IDS.modern,
      token: MOCK_TOKENS.modern,
      email: 'guest@example.com',
      created_at: stamp(1_000_000),
    }),
    blankInvitation({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-000000000005',
      event_id: MOCK_EVENT_IDS.garden,
      token: MOCK_TOKENS.garden,
      email: 'guest@example.com',
      created_at: stamp(1_000_000),
    }),
    blankInvitation({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-000000000006',
      event_id: MOCK_EVENT_IDS.classic,
      token: MOCK_TOKENS.classic,
      email: 'guest@example.com',
      created_at: stamp(1_000_000),
    }),
    blankInvitation({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-000000000007',
      event_id: MOCK_EVENT_IDS.custom,
      token: MOCK_TOKENS.custom,
      email: 'guest@example.com',
      created_at: stamp(1_000_000),
    }),
  ];
}

export interface MockApiOptions {
  seed?: boolean;
}

interface MockSnapshot {
  users: MockUser[];
  events: EventRecord[];
  invitations: Invitation[];
}

function readSnapshot(): MockSnapshot | null {
  try {
    const raw = sessionStorage.getItem(MOCK_STORE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MockSnapshot;
    if (
      !Array.isArray(parsed.users) ||
      !Array.isArray(parsed.events) ||
      !Array.isArray(parsed.invitations)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function createMockApi(options: MockApiOptions = {}): DataApi {
  const seed = options.seed !== false;
  const persisted = seed ? readSnapshot() : null;
  const users: MockUser[] = persisted
    ? persisted.users
    : seed
      ? [
          {
            id: MOCK_HOST.id,
            email: MOCK_HOST.email,
            password: MOCK_HOST.password,
            full_name: MOCK_HOST.fullName,
          },
        ]
      : [];
  const events: EventRecord[] = persisted ? persisted.events : seed ? seedEvents() : [];
  const invitations: Invitation[] = persisted
    ? persisted.invitations
    : seed
      ? seedInvitations()
      : [];

  function saveSnapshot(): void {
    if (!seed) return;
    try {
      const snapshot: MockSnapshot = { users, events, invitations };
      sessionStorage.setItem(MOCK_STORE_KEY, JSON.stringify(snapshot));
    } catch {
      // Private mode can reject the write. The in-memory store still works.
    }
  }

  saveSnapshot();
  let sessionUserId: string | null = seed ? readStoredUserId() : null;
  if (sessionUserId && !users.some((user) => user.id === sessionUserId)) sessionUserId = null;

  const listeners = new Set<(event: string, session: AuthSession | null) => void>();

  function session(): AuthSession | null {
    const user = users.find((item) => item.id === sessionUserId);
    if (!user) return null;
    return {
      accessToken: `mock-access-${user.id}`,
      user: { id: user.id, email: user.email, full_name: user.full_name },
    };
  }

  function emit(event: string): void {
    const current = session();
    for (const listener of listeners) listener(event, current);
  }

  function requireUser(): ApiResult<MockUser> {
    const down = offline<MockUser>();
    if (down) return down;
    const user = users.find((item) => item.id === sessionUserId);
    if (!user) return fail('auth', 'User not authenticated');
    return ok(user);
  }

  function publicEvent(event: EventRecord): InvitationWithEvent['events'] {
    return {
      id: event.id,
      title: event.title,
      description: event.description,
      event_date: event.event_date,
      location: event.location,
      template: event.template,
      custom_image_url: event.custom_image_url,
      registry_links: event.registry_links,
    };
  }

  const auth: AuthApi = {
    async signUp(email, password, fullName) {
      const down = offline<never>();
      if (down) return down;
      const normalized = email.trim().toLowerCase();
      if (users.some((user) => user.email === normalized)) {
        return fail('auth', 'User already registered');
      }
      const user: MockUser = {
        id: crypto.randomUUID(),
        email: normalized,
        password,
        full_name: fullName.trim() || null,
      };
      users.push(user);
      sessionUserId = user.id;
      writeStoredUserId(user.id);
      saveSnapshot();
      emit('SIGNED_IN');
      const current = session();
      return ok({ user: current?.user ?? null, session: current });
    },

    async signIn(email, password) {
      const down = offline<never>();
      if (down) return down;
      const user = users.find(
        (item) => item.email === email.trim().toLowerCase() && item.password === password,
      );
      if (!user) return fail('auth', 'Invalid login credentials');
      sessionUserId = user.id;
      writeStoredUserId(user.id);
      emit('SIGNED_IN');
      const current = session();
      if (!current) return fail('auth', 'Login failed. Please try again.');
      return ok(current);
    },

    async signOut() {
      const down = offline<null>();
      if (down) return down;
      sessionUserId = null;
      writeStoredUserId(null);
      emit('SIGNED_OUT');
      return ok(null);
    },

    async getSession() {
      const down = offline<AuthSession | null>();
      if (down) return down;
      return ok(session());
    },

    onAuthStateChange(callback) {
      listeners.add(callback);
      callback('INITIAL_SESSION', isForcedOffline() ? null : session());
      return () => listeners.delete(callback);
    },
  };

  const eventsApi: EventsApi = {
    async getAll() {
      const user = requireUser();
      if (!user.ok) return user;
      const rows = events
        .filter((event) => event.user_id === user.data.id)
        .sort((a, b) => a.event_date.localeCompare(b.event_date));
      return ok(rows);
    },

    async getById(eventId) {
      const down = offline<EventRecord>();
      if (down) return down;
      const event = events.find((item) => item.id === eventId);
      if (!event) return fail('not_found', 'Not found', 'PGRST116');
      return ok(event);
    },

    async create(input) {
      const user = requireUser();
      if (!user.ok) return user;
      const now = new Date().toISOString();
      const event: EventRecord = {
        id: crypto.randomUUID(),
        user_id: user.data.id,
        title: input.title,
        description: input.description,
        event_date: toLocalISOString(new Date(input.event_date)),
        location: input.location,
        template: input.template || 'shabby-chic',
        custom_image_url: input.custom_image_url ?? null,
        registry_links: input.registry_links ?? null,
        special_message: input.special_message ?? null,
        created_at: now,
        updated_at: now,
      };
      events.push(event);
      saveSnapshot();
      return ok(event);
    },

    async update(eventId, input) {
      const user = requireUser();
      if (!user.ok) return user;
      const event = events.find((item) => item.id === eventId && item.user_id === user.data.id);
      if (!event) return fail('not_found', 'Not found', 'PGRST116');
      event.title = input.title;
      event.description = input.description;
      event.event_date = toLocalISOString(new Date(input.event_date));
      event.location = input.location;
      event.updated_at = new Date().toISOString();
      if (input.template) event.template = input.template;
      if ('special_message' in input) event.special_message = input.special_message ?? null;
      if ('registry_links' in input) event.registry_links = input.registry_links ?? null;
      saveSnapshot();
      return ok(event);
    },

    async delete(eventId) {
      const user = requireUser();
      if (!user.ok) return user;
      const index = events.findIndex(
        (item) => item.id === eventId && item.user_id === user.data.id,
      );
      if (index === -1) return fail('not_found', 'Not found', 'PGRST116');
      events.splice(index, 1);
      for (let i = invitations.length - 1; i >= 0; i -= 1) {
        if (invitations[i].event_id === eventId) invitations.splice(i, 1);
      }
      saveSnapshot();
      return ok(null);
    },
  };

  const invitationsApi: InvitationsApi = {
    async create(eventId, emails) {
      const user = requireUser();
      if (!user.ok) return user;
      const created: Invitation[] = [];
      for (const email of emails) {
        const normalized = email.trim().toLowerCase();
        if (invitations.some((item) => item.event_id === eventId && item.email === normalized)) {
          return fail('conflict', 'That email is already invited', '23505');
        }
        const row = blankInvitation({
          id: crypto.randomUUID(),
          event_id: eventId,
          token: crypto.randomUUID(),
          email: normalized,
          created_at: new Date().toISOString(),
        });
        invitations.unshift(row);
        created.push(row);
      }
      saveSnapshot();
      return ok(created);
    },

    async createSingle(eventId, email) {
      const user = requireUser();
      if (!user.ok) return user;
      const normalized = email ? email.trim().toLowerCase() : null;
      if (
        normalized &&
        invitations.some((item) => item.event_id === eventId && item.email === normalized)
      ) {
        return fail('conflict', 'That email is already invited', '23505');
      }
      const row = blankInvitation({
        id: crypto.randomUUID(),
        event_id: eventId,
        token: crypto.randomUUID(),
        email: normalized,
        created_at: new Date().toISOString(),
      });
      invitations.unshift(row);
      saveSnapshot();
      return ok(row);
    },

    async getByEvent(eventId) {
      const user = requireUser();
      if (!user.ok) return user;
      const rows = invitations
        .filter((item) => item.event_id === eventId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
      return ok(rows);
    },

    async delete(invitationId) {
      const user = requireUser();
      if (!user.ok) return user;
      const index = invitations.findIndex((item) => item.id === invitationId);
      if (index === -1) return fail('not_found', 'Not found', 'PGRST116');
      invitations.splice(index, 1);
      saveSnapshot();
      return ok(null);
    },

    async getStats(eventId) {
      const user = requireUser();
      if (!user.ok) return user;
      return ok(
        tallyStats(
          invitations
            .filter((item) => item.event_id === eventId)
            .map((item) => ({ status: item.status, guest_count: item.guest_count })),
        ),
      );
    },

    async regenerateToken(invitationId) {
      const user = requireUser();
      if (!user.ok) return user;
      const row = invitations.find((item) => item.id === invitationId);
      if (!row) return fail('not_found', 'Not found', 'PGRST116');
      row.token = crypto.randomUUID();
      row.sent_at = null;
      saveSnapshot();
      return ok(row);
    },

    async markSent(invitationId, sentAt = new Date().toISOString()) {
      const user = requireUser();
      if (!user.ok) return user;
      const row = invitations.find((item) => item.id === invitationId);
      if (!row) return fail('not_found', 'Not found', 'PGRST116');
      row.sent_at = sentAt;
      saveSnapshot();
      return ok(null);
    },
  };

  const storage: StorageApi = {
    async uploadInvitationImage(file) {
      const user = requireUser();
      if (!user.ok) return user;
      const ext = file.name.split('.').pop() || 'jpg';
      const path = `${user.data.id}/${Date.now()}.${ext}`;
      return ok({
        path,
        url: `https://mock.synathrozo.local/storage/v1/object/public/invitation-images/${path}`,
      });
    },
  };

  const email: EmailApi = {
    async sendInvitation(invitation, event, options = {}) {
      const user = requireUser();
      if (!user.ok) return user;
      if (!invitation.email) return fail('validation', 'No email address');
      if (invitation.email.startsWith('bounce@')) {
        return fail('unknown', 'Mailbox rejected the message');
      }
      void event;
      void options;
      invitation.sent_at = new Date().toISOString();
      const stored = invitations.find((item) => item.id === invitation.id);
      if (stored) stored.sent_at = invitation.sent_at;
      saveSnapshot();
      return ok({ id: `mock-email-${invitation.id}` });
    },

    async sendBulk(list, event, onProgress) {
      const results = { success: 0, failed: 0, errors: [] as { email: string; error: string }[] };
      for (let i = 0; i < list.length; i += 1) {
        const invitation = list[i];
        if (!invitation.email) {
          results.failed += 1;
          results.errors.push({ email: 'No email', error: 'No email address' });
        } else {
          const result = await email.sendInvitation(invitation, event);
          if (result.ok) results.success += 1;
          else {
            results.failed += 1;
            results.errors.push({ email: invitation.email, error: result.error.message });
          }
        }
        onProgress?.({
          current: i + 1,
          total: list.length,
          success: results.success,
          failed: results.failed,
        });
      }
      return results;
    },

    async checkConfiguration() {
      return !isForcedOffline();
    },
  };

  const guest: GuestApi = {
    async getInvitationByToken(token) {
      if (token === MOCK_TOKENS.offline) return fail('network', networkMessage());
      if (token === MOCK_TOKENS.denied) {
        return fail('auth', 'Missing or insufficient permissions.', 'permission-denied');
      }
      if (token === MOCK_TOKENS.config) {
        throw new Error('Firebase web config is missing. Set the VITE_FIREBASE_* variables.');
      }
      if (token === MOCK_TOKENS.slow) return new Promise(() => {});
      const down = offline<InvitationWithEvent>();
      if (down) return down;
      const invitation = invitations.find((item) => item.token === token);
      if (!invitation) return fail('not_found', 'Not found', 'PGRST116');
      const event = events.find((item) => item.id === invitation.event_id);
      return ok({ ...invitation, events: event ? publicEvent(event) : null });
    },

    async respondToInvitation(token, data) {
      const down = offline<Invitation>();
      if (down) return down;
      const validated = validateRsvpInput(data);
      if (!validated.ok) return validated;
      const invitation = invitations.find((item) => item.token === token);
      if (!invitation) return fail('not_found', 'Not found', 'PGRST116');
      const input = validated.data;
      invitation.name = input.name;
      invitation.phone = input.phone;
      invitation.email = input.email;
      invitation.status = input.attending ? 'accepted' : 'declined';
      invitation.guest_count = input.guest_count;
      invitation.message = input.message;
      invitation.responded_at = new Date().toISOString();
      saveSnapshot();
      return ok({ ...invitation });
    },

    async markOpened(token) {
      const down = offline<Invitation | null>();
      if (down) return down;
      const invitation = invitations.find(
        (item) => item.token === token && item.status === 'pending',
      );
      if (!invitation) return ok(null);
      invitation.status = 'opened';
      invitation.opened_at = new Date().toISOString();
      saveSnapshot();
      return ok({ ...invitation });
    },

    async createWalkInRsvp(eventId, data) {
      const down = offline<Invitation>();
      if (down) return down;
      const validated = validateRsvpInput(data);
      if (!validated.ok) return validated;
      if (!events.some((item) => item.id === eventId))
        return fail('not_found', 'Not found', 'PGRST116');
      const input = validated.data;
      const row = blankInvitation({
        id: crypto.randomUUID(),
        event_id: eventId,
        token: crypto.randomUUID(),
        name: input.name,
        phone: input.phone,
        email: input.email,
        status: input.attending ? 'accepted' : 'declined',
        guest_count: input.guest_count,
        message: input.message,
        responded_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      });
      invitations.unshift(row);
      saveSnapshot();
      return ok(row);
    },
  };

  return { auth, events: eventsApi, invitations: invitationsApi, storage, email, guest };
}

export { getStatusDisplay, pendingIncludingOpened };
