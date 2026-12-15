const SIMPLE_LEGACY: Record<string, string> = {
  '/index.html': '/login',
  '/signup.html': '/signup',
  '/landing.html': '/',
  '/dashboard.html': '/dashboard',
  '/create-event.html': '/events/new',
};

function restQuery(search: string, drop: string[]): string {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  for (const key of drop) params.delete(key);
  const rest = params.toString();
  return rest ? `?${rest}` : '';
}

/**
 * Map a legacy static URL (path + query) to the SPA path.
 * Returns null when the path is not a legacy redirect.
 *
 * Confirmed from the old pages:
 * - event-detail.html?id=
 * - manage-invitations.html?id=  (`event` is accepted as a fallback)
 * - rsvp.html?token= and rsvp.html?event= stay on the RSVP page (not a redirect)
 */
export function mapLegacyLocation(pathname: string, search = ''): string | null {
  if (pathname === '/event-detail.html') {
    const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
    const id = params.get('id');
    if (!id) return '/dashboard';
    return `/events/${encodeURIComponent(id)}${restQuery(search, ['id'])}`;
  }

  if (pathname === '/manage-invitations.html') {
    const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
    const id = params.get('id') || params.get('event');
    if (!id) return '/dashboard';
    return `/events/${encodeURIComponent(id)}/invitations${restQuery(search, ['id', 'event'])}`;
  }

  if (pathname in SIMPLE_LEGACY) {
    return `${SIMPLE_LEGACY[pathname]}${search}`;
  }

  return null;
}

export function isRsvpPath(pathname: string): boolean {
  return pathname === '/rsvp.html' || pathname === '/rsvp';
}

/** Canonical guest link. Emails already sent, and PR #2's validator, require this shape. */
const CANONICAL_RSVP =
  /^https:\/\/(www\.)?synathrozo\.com\/rsvp\.html\?token=[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Canonical guest link. Emails already sent require /rsvp.html?token=<uuid>. */
export function getRsvpLink(token: string, origin = 'https://synathrozo.com'): string {
  return `${origin}/rsvp.html?token=${token}`;
}

/** Production links the email function accepts. Local preview links use the current origin instead. */
export function isCanonicalGuestLink(link: string): boolean {
  return CANONICAL_RSVP.test(link);
}

export function getWalkInLink(eventId: string, origin = 'https://synathrozo.com'): string {
  return `${origin}/rsvp.html?event=${eventId}`;
}

export function browserOrigin(): string {
  if (typeof window === 'undefined') return 'https://synathrozo.com';
  return window.location.origin;
}
