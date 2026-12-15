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
} from 'firebase/firestore';
import { getFirebase } from '../firebase';
import { asApiError, fail, ok, type ApiResult } from '../result';
import { requireHostId } from './auth';
import { invitationFromDoc, newInvitationDoc } from './firestoreMap';
import type { Invitation, InvitationStats, StatusDisplay } from './types';

export interface InvitationsApi {
  create(eventId: string, emails: string[]): Promise<ApiResult<Invitation[]>>;
  createSingle(eventId: string, email: string | null): Promise<ApiResult<Invitation>>;
  getByEvent(eventId: string): Promise<ApiResult<Invitation[]>>;
  delete(invitationId: string): Promise<ApiResult<null>>;
  getStats(eventId: string): Promise<ApiResult<InvitationStats>>;
  regenerateToken(invitationId: string): Promise<ApiResult<Invitation>>;
  markSent(invitationId: string, sentAt?: string): Promise<ApiResult<null>>;
}

export function getStatusDisplay(status: string | null | undefined): StatusDisplay {
  const statusMap: Record<string, StatusDisplay> = {
    pending: { label: 'Pending', className: 'status-pending' },
    opened: { label: 'Opened', className: 'status-opened' },
    accepted: { label: 'Attending', className: 'status-accepted' },
    declined: { label: 'Declined', className: 'status-declined' },
  };
  if (status && statusMap[status]) return statusMap[status];
  return { label: status && status !== 'undefined' ? status : 'Unknown', className: '' };
}

export function tallyStats(
  rows: { status: string; guest_count: number | null }[],
): InvitationStats {
  const stats: InvitationStats = {
    total: rows.length,
    pending: 0,
    opened: 0,
    accepted: 0,
    declined: 0,
    totalGuests: 0,
  };
  for (const inv of rows) {
    if (inv.status === 'pending') stats.pending += 1;
    else if (inv.status === 'opened') stats.opened += 1;
    else if (inv.status === 'accepted') {
      stats.accepted += 1;
      stats.totalGuests += inv.guest_count || 1;
    } else if (inv.status === 'declined') stats.declined += 1;
  }
  return stats;
}

/** Pending on the host screens includes opened invitations that have not been answered. */
export function pendingIncludingOpened(stats: InvitationStats): number {
  return stats.pending + stats.opened;
}

async function hostEvent(eventId: string): Promise<ApiResult<string>> {
  const host = await requireHostId();
  if (!host.ok) return host;
  const { db } = getFirebase();
  const event = await getDoc(doc(db, 'events', eventId));
  if (!event.exists() || event.data().hostId !== host.data)
    return fail('not_found', 'Not found', 'not-found');
  return ok(host.data);
}

export function createFirebaseInvitationsApi(): InvitationsApi {
  return {
    async create(eventId, emails) {
      try {
        const host = await hostEvent(eventId);
        if (!host.ok) return host;
        const existing = await this.getByEvent(eventId);
        if (!existing.ok) return existing;
        const taken = new Set(
          existing.data.map((item) => item.email?.toLowerCase()).filter(Boolean),
        );
        const { db } = getFirebase();
        const created: Invitation[] = [];
        for (const email of emails) {
          const normalized = email.trim().toLowerCase();
          if (taken.has(normalized))
            return fail('conflict', 'That email is already invited', 'already-exists');
          const token = crypto.randomUUID();
          const body = newInvitationDoc({ token, eventId, hostId: host.data, email: normalized });
          await setDoc(doc(db, 'invitations', token), body);
          taken.add(normalized);
          created.push(invitationFromDoc(token, body));
        }
        return ok(created);
      } catch (error) {
        return asApiError(error);
      }
    },

    async createSingle(eventId, email) {
      const result = await this.create(eventId, email ? [email] : []);
      if (!result.ok) return result;
      if (!email) {
        try {
          const host = await hostEvent(eventId);
          if (!host.ok) return host;
          const token = crypto.randomUUID();
          const body = newInvitationDoc({ token, eventId, hostId: host.data, email: null });
          const { db } = getFirebase();
          await setDoc(doc(db, 'invitations', token), body);
          return ok(invitationFromDoc(token, body));
        } catch (error) {
          return asApiError(error);
        }
      }
      const row = result.data[0];
      if (!row) return fail('unknown', 'Could not add the guest');
      return ok(row);
    },

    async getByEvent(eventId) {
      try {
        const host = await requireHostId();
        if (!host.ok) return host;
        const { db } = getFirebase();
        const rows = await getDocs(
          query(
            collection(db, 'invitations'),
            where('hostId', '==', host.data),
            where('eventId', '==', eventId),
            orderBy('createdAt', 'desc'),
          ),
        );
        return ok(rows.docs.map((row) => invitationFromDoc(row.id, row.data())));
      } catch (error) {
        return asApiError(error);
      }
    },

    async delete(invitationId) {
      try {
        const host = await requireHostId();
        if (!host.ok) return host;
        const { db } = getFirebase();
        const ref = doc(db, 'invitations', invitationId);
        const current = await getDoc(ref);
        if (!current.exists() || current.data().hostId !== host.data) {
          return fail('not_found', 'Not found', 'not-found');
        }
        await deleteDoc(ref);
        return ok(null);
      } catch (error) {
        return asApiError(error);
      }
    },

    async getStats(eventId) {
      const rows = await this.getByEvent(eventId);
      if (!rows.ok) return rows;
      return ok(
        tallyStats(
          rows.data.map((item) => ({ status: item.status, guest_count: item.guest_count })),
        ),
      );
    },

    async regenerateToken(invitationId) {
      try {
        const host = await requireHostId();
        if (!host.ok) return host;
        const { db } = getFirebase();
        const currentRef = doc(db, 'invitations', invitationId);
        const current = await getDoc(currentRef);
        if (!current.exists() || current.data().hostId !== host.data) {
          return fail('not_found', 'Not found', 'not-found');
        }
        const nextToken = crypto.randomUUID();
        const next = { ...current.data(), token: nextToken, sentAt: null };
        await setDoc(doc(db, 'invitations', nextToken), next);
        await deleteDoc(currentRef);
        return ok(invitationFromDoc(nextToken, next));
      } catch (error) {
        return asApiError(error);
      }
    },

    async markSent(invitationId, sentAt = new Date().toISOString()) {
      try {
        const host = await requireHostId();
        if (!host.ok) return host;
        const { db } = getFirebase();
        const ref = doc(db, 'invitations', invitationId);
        const current = await getDoc(ref);
        if (!current.exists() || current.data().hostId !== host.data) {
          return fail('not_found', 'Not found', 'not-found');
        }
        await setDoc(ref, { ...current.data(), sentAt });
        return ok(null);
      } catch (error) {
        return asApiError(error);
      }
    },
  };
}
