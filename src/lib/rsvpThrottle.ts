const HOUR_MS = 60 * 60 * 1000;

function key(eventId: string): string {
  return `rsvp_submitted_${eventId}`;
}

/** Walk-in RSVPs (no invitation token) may be submitted once per event per hour. */
export function canSubmitRSVP(eventId: string, now = Date.now()): boolean {
  try {
    const last = localStorage.getItem(key(eventId));
    if (!last) return true;
    const parsed = Number.parseInt(last, 10);
    if (!Number.isFinite(parsed)) return true;
    return now - parsed > HOUR_MS;
  } catch {
    return true;
  }
}

export function recordRSVPSubmission(eventId: string, now = Date.now()): void {
  try {
    localStorage.setItem(key(eventId), String(now));
  } catch {
    // Private mode or a full quota should not block a successful RSVP.
  }
}
