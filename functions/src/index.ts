/**
 * Invitation email Cloud Function. This file is source only.
 * Do not deploy it from this branch. Jadiel has to create the Firebase project,
 * set RESEND_API_KEY and FROM_EMAIL, and deploy after Trey reviews it.
 *
 * It replaces the Supabase Edge Function `send-invitation-email`.
 * The signed-in host's Firebase ID token is the bearer token. The function
 * loads the invitation and event from Firestore instead of trusting the body.
 */
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { onRequest } from 'firebase-functions/v2/https';

initializeApp();

const PRODUCTION_ORIGINS = ['https://synathrozo.com', 'https://www.synathrozo.com'];
const RSVP_LINK =
  /^https:\/\/(www\.)?synathrozo\.com\/rsvp\.html\?token=([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

function allowedOrigin(origin: string | undefined): string {
  if (origin && PRODUCTION_ORIGINS.includes(origin)) return origin;
  if (
    process.env.FUNCTIONS_EMULATOR === 'true' &&
    origin &&
    /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)
  ) {
    return origin;
  }
  return PRODUCTION_ORIGINS[0];
}

interface RegistryLink {
  name: string;
  url: string;
}

function emailHtml(input: {
  eventTitle: string;
  formattedEventDate: string;
  eventLocation: string | null;
  eventDescription: string | null;
  specialMessage: string | null;
  guestName: string | null;
  rsvpLink: string;
  templateId: string;
  customImageUrl: string | null;
  isConfirmation: boolean;
  registryLinks: RegistryLink[] | null;
}): string {
  const styles: Record<string, { bg: string; accent: string; text: string; button: string }> = {
    'shabby-chic': { bg: '#fef9f6', accent: '#b87878', text: '#806868', button: '#c49090' },
    'modern-dark': { bg: '#1a1a2e', accent: '#d4af37', text: '#e0e0e0', button: '#d4af37' },
    'garden-party': { bg: '#f0f7f0', accent: '#4a7c59', text: '#2d5a3d', button: '#4a7c59' },
    'classic-formal': { bg: '#ffffff', accent: '#2c2c2c', text: '#333333', button: '#2c2c2c' },
    custom: { bg: '#ffffff', accent: '#6366f1', text: '#374151', button: '#6366f1' },
  };
  const style = styles[input.templateId] ?? styles['shabby-chic'];
  const isDark = input.templateId === 'modern-dark';
  const image =
    input.customImageUrl && /^https:\/\//i.test(input.customImageUrl)
      ? `<img src="${escapeHtml(input.customImageUrl)}" alt="Invitation" style="max-width:100%;border-radius:8px;" />`
      : '';
  const registry =
    input.isConfirmation && input.registryLinks && input.registryLinks.length > 0
      ? input.registryLinks
          .filter((link) => /^https?:\/\//i.test(link.url))
          .map((link) => `<a href="${escapeHtml(link.url)}">${escapeHtml(link.name)}</a>`)
          .join(' ')
      : '';
  const action = input.isConfirmation
    ? registry || '<p>We look forward to seeing you there!</p>'
    : `<a href="${escapeHtml(input.rsvpLink)}">RSVP Now</a>`;

  return `<!DOCTYPE html><html><body style="font-family:Georgia,serif;background:#f5f5f5;">
    <div style="max-width:500px;margin:40px auto;background:${style.bg};color:${style.text};padding:30px;border-radius:12px;">
      <p style="color:${style.accent};letter-spacing:2px;text-transform:uppercase;">${input.isConfirmation ? "You're Attending!" : "You're Invited"}</p>
      <h1 style="color:${style.accent};font-weight:normal;">${escapeHtml(input.eventTitle)}</h1>
      ${image}
      ${input.guestName ? `<p>Dear ${escapeHtml(input.guestName)},</p>` : ''}
      <p><strong>When</strong><br>${escapeHtml(input.formattedEventDate)}</p>
      ${input.eventLocation ? `<p><strong>Where</strong><br>${escapeHtml(input.eventLocation)}</p>` : ''}
      ${input.eventDescription ? `<p><em>${escapeHtml(input.eventDescription)}</em></p>` : ''}
      ${input.specialMessage ? `<p><strong>Special activities</strong><br>${escapeHtml(input.specialMessage)}</p>` : ''}
      ${action}
      <p>Sent with love via Synathrozo</p>
    </div>
  </body></html>`;
}

export const sendInvitationEmail = onRequest(async (req, res) => {
  const origin = allowedOrigin(req.get('origin'));
  res.set('Access-Control-Allow-Origin', origin);
  res.set('Access-Control-Allow-Headers', 'authorization, content-type');
  res.set('Vary', 'Origin');

  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ success: false, error: 'POST only' });
    return;
  }

  try {
    const header = req.get('authorization') || '';
    const idToken = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!idToken) {
      res.status(401).json({ success: false, error: 'Not authenticated' });
      return;
    }
    const decoded = await getAuth().verifyIdToken(idToken);
    const body = req.body as {
      rsvpLink?: string;
      isConfirmation?: boolean;
      formattedEventDate?: string;
    };
    const match = body.rsvpLink ? RSVP_LINK.exec(body.rsvpLink) : null;
    if (!match) {
      res.status(400).json({ success: false, error: 'Invalid rsvpLink' });
      return;
    }
    const token = match[2];
    const db = getFirestore();
    const invitationSnap = await db.collection('invitations').doc(token).get();
    if (!invitationSnap.exists) {
      res.status(404).json({ success: false, error: 'Invitation not found' });
      return;
    }
    const invitation = invitationSnap.data() || {};
    if (invitation.hostId !== decoded.uid) {
      res.status(403).json({ success: false, error: 'You do not host this event' });
      return;
    }
    if (typeof invitation.email !== 'string' || !invitation.email) {
      res.status(400).json({ success: false, error: 'No email address' });
      return;
    }
    const eventSnap = await db.collection('events').doc(String(invitation.eventId)).get();
    if (!eventSnap.exists) {
      res.status(404).json({ success: false, error: 'Event not found' });
      return;
    }
    const event = eventSnap.data() || {};
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      res.status(500).json({ success: false, error: 'RESEND_API_KEY is not configured' });
      return;
    }

    const html = emailHtml({
      eventTitle: String(event.title || ''),
      formattedEventDate: body.formattedEventDate || String(event.eventDate || ''),
      eventLocation: (event.location as string | null) ?? null,
      eventDescription: (event.description as string | null) ?? null,
      specialMessage: (event.specialMessage as string | null) ?? null,
      guestName: (invitation.name as string | null) ?? null,
      rsvpLink: body.rsvpLink || '',
      templateId: String(event.template || 'shabby-chic'),
      customImageUrl: (event.customImageUrl as string | null) ?? null,
      isConfirmation: body.isConfirmation === true,
      registryLinks: Array.isArray(event.registryLinks)
        ? (event.registryLinks as RegistryLink[])
        : null,
    });

    const from = process.env.FROM_EMAIL || 'Synathrozo <invitations@synathrozo.com>';
    const subject =
      body.isConfirmation === true
        ? `RSVP Confirmed: ${String(event.title || 'your event')}`
        : `You're Invited: ${String(event.title || 'an event')}`;
    const sent = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from,
        to: [invitation.email],
        subject,
        html,
      }),
    });
    const payload = (await sent.json()) as { id?: string; message?: string };
    if (!sent.ok) {
      res.status(400).json({ success: false, error: payload.message || 'Failed to send email' });
      return;
    }
    res.status(200).json({ success: true, id: payload.id ?? null });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    res.status(400).json({ success: false, error: message });
  }
});
