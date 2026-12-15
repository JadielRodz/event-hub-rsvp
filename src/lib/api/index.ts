import { createFirebaseAuthApi, type AuthApi } from './auth';
import { createFirebaseEmailApi, type EmailApi } from './email';
import { createFirebaseEventsApi, type EventsApi } from './events';
import { createFirebaseGuestApi, type GuestApi } from './guest';
import { createFirebaseInvitationsApi, type InvitationsApi } from './invitations';
import { createMockApi } from './mock';
import { createFirebaseStorageApi, type StorageApi } from './storage';

export interface DataApi {
  auth: AuthApi;
  events: EventsApi;
  invitations: InvitationsApi;
  storage: StorageApi;
  email: EmailApi;
  guest: GuestApi;
}

export function usesMockApi(): boolean {
  return import.meta.env.VITE_USE_MOCK_API === 'true';
}

export function createFirebaseDataApi(): DataApi {
  const invitations = createFirebaseInvitationsApi();
  return {
    auth: createFirebaseAuthApi(),
    events: createFirebaseEventsApi(),
    invitations,
    storage: createFirebaseStorageApi(),
    email: createFirebaseEmailApi(invitations),
    guest: createFirebaseGuestApi(),
  };
}

export function createApi(): DataApi {
  if (usesMockApi()) return createMockApi();
  return createFirebaseDataApi();
}

let singleton: DataApi | null = null;

export function getApi(): DataApi {
  if (!singleton) singleton = createApi();
  return singleton;
}

export { createMockApi };
