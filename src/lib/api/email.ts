import { formatDate } from '../dates';
import { emailFunctionUrl, getFirebase } from '../firebase';
import { browserOrigin, getRsvpLink } from '../routes';
import { asApiError, displayMessage, fail, ok, type ApiResult } from '../result';
import type {
  BulkEmailProgress,
  BulkEmailResult,
  EmailPayloadOptions,
  EventRecord,
  Invitation,
} from './types';
import type { InvitationsApi } from './invitations';

/** Gap between bulk sends. Matches the legacy client so we stay under provider rate limits. */
export const EMAIL_SEND_GAP_MS = 200;

export interface EmailApi {
  sendInvitation(
    invitation: Invitation,
    event: EventRecord,
    options?: EmailPayloadOptions,
  ): Promise<ApiResult<{ id: string | null }>>;
  sendBulk(
    invitations: Invitation[],
    event: EventRecord,
    onProgress?: (progress: BulkEmailProgress) => void,
  ): Promise<BulkEmailResult>;
  checkConfiguration(): Promise<boolean>;
}

interface EmailBody {
  to: string | null;
  guestName: string | null;
  eventTitle: string;
  eventDate: string;
  formattedEventDate: string;
  eventLocation: string | null;
  eventDescription: string | null;
  rsvpLink: string;
  templateId: string;
  customImageUrl: string | null;
  isConfirmation: boolean;
  registryLinks: EventRecord['registry_links'];
  specialMessage: string | null;
  invitationId: string;
}

function buildBody(invitation: Invitation, event: EventRecord, isConfirmation: boolean): EmailBody {
  return {
    to: invitation.email,
    guestName: invitation.name || null,
    eventTitle: event.title,
    eventDate: event.event_date,
    formattedEventDate: formatDate(event.event_date),
    eventLocation: event.location || null,
    eventDescription: event.description || null,
    rsvpLink: getRsvpLink(invitation.token, browserOrigin()),
    templateId: event.template || 'shabby-chic',
    customImageUrl: event.custom_image_url || null,
    isConfirmation,
    registryLinks: event.registry_links || null,
    specialMessage: event.special_message || null,
    invitationId: invitation.id,
  };
}

export function createFirebaseEmailApi(invitations: InvitationsApi): EmailApi {
  return {
    async sendInvitation(invitation, event, options = {}) {
      try {
        const url = emailFunctionUrl();
        if (!url) return fail('unknown', 'Email sending is not configured yet');
        const { auth } = getFirebase();
        await auth.authStateReady();
        const accessToken = await auth.currentUser?.getIdToken();
        if (!accessToken) return fail('auth', 'Not authenticated');

        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify(buildBody(invitation, event, options.isConfirmation === true)),
        });

        let payload: { success?: boolean; error?: string; id?: string } = {};
        try {
          payload = (await response.json()) as typeof payload;
        } catch {
          payload = {};
        }
        if (!response.ok || !payload.success) {
          return fail('unknown', displayMessage(payload.error, 'Failed to send email'));
        }
        await invitations.markSent(invitation.id);
        return ok({ id: payload.id ?? null });
      } catch (error) {
        return asApiError(error);
      }
    },

    async sendBulk(list, event, onProgress) {
      const results: BulkEmailResult = { success: 0, failed: 0, errors: [] };
      for (let i = 0; i < list.length; i += 1) {
        const invitation = list[i];
        if (!invitation.email) {
          results.failed += 1;
          results.errors.push({ email: 'No email', error: 'No email address' });
        } else {
          const result = await this.sendInvitation(invitation, event);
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
        if (i < list.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, EMAIL_SEND_GAP_MS));
        }
      }
      return results;
    },

    async checkConfiguration() {
      const url = emailFunctionUrl();
      if (!url) return false;
      try {
        const response = await fetch(url, { method: 'OPTIONS' });
        return response.ok;
      } catch {
        return false;
      }
    },
  };
}
