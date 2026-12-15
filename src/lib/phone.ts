export function digitsOnly(phone: string | null | undefined): string {
  return (phone || '').replace(/\D/g, '');
}

export function isValidPhone(phone: string | null | undefined): boolean {
  const digits = digitsOnly(phone);
  return digits.length >= 10 && digits.length <= 15;
}

/** Match the legacy RSVP input mask (US grouping, first 10 digits). */
export function formatPhoneInput(value: string): string {
  const digits = digitsOnly(value);
  if (digits.length >= 6) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
  }
  if (digits.length >= 3) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  }
  return digits;
}

export function formatPhoneDisplay(phone: string | null | undefined): string {
  if (!phone) return '—';
  const cleaned = digitsOnly(phone);
  if (cleaned.length === 10) {
    return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
  }
  return phone;
}

/** Attending guests are clamped to 1–20. Declining stores 0. */
export function clampGuestCount(attending: boolean, raw: number): number {
  if (!attending) return 0;
  const parsed = Number.isFinite(raw) ? Math.trunc(raw) : 1;
  return Math.min(Math.max(parsed || 1, 1), 20);
}
