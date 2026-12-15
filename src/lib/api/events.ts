import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { toLocalISOString } from '../dates';
import { getFirebase } from '../firebase';
import { asApiError, fail, ok, type ApiResult } from '../result';
import { requireHostId } from './auth';
import { eventFromDoc, eventToDoc } from './firestoreMap';
import type { EventInput, EventRecord, EventUpdate } from './types';

export interface EventsApi {
  getAll(): Promise<ApiResult<EventRecord[]>>;
  getById(eventId: string): Promise<ApiResult<EventRecord>>;
  create(input: EventInput): Promise<ApiResult<EventRecord>>;
  update(eventId: string, input: EventUpdate): Promise<ApiResult<EventRecord>>;
  delete(eventId: string): Promise<ApiResult<null>>;
}

export function createFirebaseEventsApi(): EventsApi {
  return {
    async getAll() {
      try {
        const host = await requireHostId();
        if (!host.ok) return host;
        const { db } = getFirebase();
        const rows = await getDocs(
          query(
            collection(db, 'events'),
            where('hostId', '==', host.data),
            orderBy('eventDate', 'asc'),
          ),
        );
        return ok(rows.docs.map((row) => eventFromDoc(row.id, row.data())));
      } catch (error) {
        return asApiError(error);
      }
    },

    async getById(eventId) {
      try {
        const { db } = getFirebase();
        const row = await getDoc(doc(db, 'events', eventId));
        if (!row.exists()) return fail('not_found', 'Not found', 'not-found');
        return ok(eventFromDoc(row.id, row.data()));
      } catch (error) {
        return asApiError(error);
      }
    },

    async create(input) {
      try {
        const host = await requireHostId();
        if (!host.ok) return host;
        const { db } = getFirebase();
        const id = crypto.randomUUID();
        const now = new Date().toISOString();
        const body = eventToDoc(
          {
            hostId: host.data,
            title: input.title,
            description: input.description,
            eventDate: toLocalISOString(new Date(input.event_date)),
            location: input.location,
            template: input.template || 'shabby-chic',
            customImageUrl: input.custom_image_url,
            registryLinks: input.registry_links,
            specialMessage: input.special_message,
          },
          now,
        );
        await setDoc(doc(db, 'events', id), body);
        return ok(eventFromDoc(id, body));
      } catch (error) {
        return asApiError(error);
      }
    },

    async update(eventId, input) {
      try {
        const host = await requireHostId();
        if (!host.ok) return host;
        const { db } = getFirebase();
        const ref = doc(db, 'events', eventId);
        const current = await getDoc(ref);
        if (!current.exists() || current.data().hostId !== host.data) {
          return fail('not_found', 'Not found', 'not-found');
        }
        const next: DocumentData = {
          ...current.data(),
          title: input.title,
          description: input.description,
          eventDate: toLocalISOString(new Date(input.event_date)),
          location: input.location,
          updatedAt: new Date().toISOString(),
        };
        if (input.template) next.template = input.template;
        if ('special_message' in input) next.specialMessage = input.special_message ?? null;
        if ('registry_links' in input) next.registryLinks = input.registry_links ?? null;
        await setDoc(ref, next);
        return ok(eventFromDoc(eventId, next));
      } catch (error) {
        return asApiError(error);
      }
    },

    async delete(eventId) {
      try {
        const host = await requireHostId();
        if (!host.ok) return host;
        const { db } = getFirebase();
        const ref = doc(db, 'events', eventId);
        const current = await getDoc(ref);
        if (!current.exists() || current.data().hostId !== host.data) {
          return fail('not_found', 'Not found', 'not-found');
        }
        const guests = await getDocs(
          query(
            collection(db, 'invitations'),
            where('hostId', '==', host.data),
            where('eventId', '==', eventId),
          ),
        );
        await Promise.all(guests.docs.map((guest) => deleteDoc(guest.ref)));
        await deleteDoc(ref);
        return ok(null);
      } catch (error) {
        return asApiError(error);
      }
    },
  };
}
