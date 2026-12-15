/**
 * Public guest operations.
 *
 * Firestore stores one invitation per document, and the document id is the
 * guest token. These functions read or update that single document. They must
 * not list the invitations collection. Guests who know a token can open that
 * invitation only.
 *
 * The draft rules in firebase/firestore.rules are not approved. Trey still
 * needs to review them before anyone relies on them.
 */
import { doc, getDoc, runTransaction, setDoc } from 'firebase/firestore';
import { getFirebase } from '../firebase';
import { clampGuestCount, isValidPhone } from '../phone';
import { asApiError, fail, ok, type ApiResult } from '../result';
import { invitationFromDoc, newInvitationDoc, publicEventFromDoc } from './firestoreMap';
import type { Invitation, InvitationWithEvent, RsvpResponseInput } from './types';

export interface GuestApi {
  getInvitationByToken(token: string): Promise<ApiResult<InvitationWithEvent>>;
  respondToInvitation(token: string, data: RsvpResponseInput): Promise<ApiResult<Invitation>>;
  markOpened(token: string): Promise<ApiResult<Invitation | null>>;
  createWalkInRsvp(eventId: string, data: RsvpResponseInput): Promise<ApiResult<Invitation>>;
}

export function validateRsvpInput(data: RsvpResponseInput): ApiResult<RsvpResponseInput> {
  if (!isValidPhone(data.phone)) {
    return fail('validation', 'Please enter a valid phone number');
  }
  return ok({
    ...data,
    name: data.name.trim(),
    phone: data.phone.replace(/\D/g, ''),
    email: data.email?.trim() ? data.email.trim() : null,
    guest_count: clampGuestCount(data.attending, data.guest_count),
    message: data.message?.trim() ? data.message.trim() : null,
  });
}

export function createFirebaseGuestApi(): GuestApi {
  return {
    async getInvitationByToken(token) {
      try {
        const { db } = getFirebase();
        const row = await getDoc(doc(db, 'invitations', token));
        if (!row.exists()) return fail('not_found', 'Not found', 'not-found');
        const invitation = invitationFromDoc(row.id, row.data());
        const eventRow = await getDoc(doc(db, 'events', invitation.event_id));
        return ok({
          ...invitation,
          events: eventRow.exists() ? publicEventFromDoc(eventRow.id, eventRow.data()) : null,
        });
      } catch (error) {
        return asApiError(error);
      }
    },

    async respondToInvitation(token, data) {
      const validated = validateRsvpInput(data);
      if (!validated.ok) return validated;
      const input = validated.data;
      try {
        const { db } = getFirebase();
        const ref = doc(db, 'invitations', token);
        const row = await getDoc(ref);
        if (!row.exists()) return fail('not_found', 'Not found', 'not-found');
        const next = {
          ...row.data(),
          name: input.name,
          phone: input.phone,
          email: input.email,
          status: input.attending ? 'accepted' : 'declined',
          guestCount: input.guest_count,
          message: input.message,
          respondedAt: new Date().toISOString(),
        };
        await setDoc(ref, next);
        return ok(invitationFromDoc(token, next));
      } catch (error) {
        return asApiError(error);
      }
    },

    async markOpened(token) {
      try {
        const { db } = getFirebase();
        const ref = doc(db, 'invitations', token);
        const updated = await runTransaction(db, async (transaction) => {
          const row = await transaction.get(ref);
          if (!row.exists() || row.data().status !== 'pending') return null;
          const next = { ...row.data(), status: 'opened', openedAt: new Date().toISOString() };
          transaction.set(ref, next);
          return next;
        });
        return ok(updated ? invitationFromDoc(token, updated) : null);
      } catch (error) {
        return asApiError(error);
      }
    },

    async createWalkInRsvp(eventId, data) {
      const validated = validateRsvpInput(data);
      if (!validated.ok) return validated;
      const input = validated.data;
      try {
        const { db } = getFirebase();
        const eventRow = await getDoc(doc(db, 'events', eventId));
        if (!eventRow.exists()) return fail('not_found', 'Not found', 'not-found');
        const token = crypto.randomUUID();
        const body = newInvitationDoc({
          token,
          eventId,
          hostId: String(eventRow.data().hostId ?? ''),
          email: input.email,
          name: input.name,
          phone: input.phone,
          status: input.attending ? 'accepted' : 'declined',
          guestCount: input.guest_count,
          message: input.message,
          respondedAt: new Date().toISOString(),
        });
        await setDoc(doc(db, 'invitations', token), body);
        return ok(invitationFromDoc(token, body));
      } catch (error) {
        return asApiError(error);
      }
    },
  };
}
