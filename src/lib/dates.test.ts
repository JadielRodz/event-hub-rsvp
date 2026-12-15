import { formatDateForInput, getRelativeTime, isPastDate, toLocalISOString } from './dates';

describe('toLocalISOString', () => {
  it('keeps the local clock time and appends an offset', () => {
    const iso = toLocalISOString(new Date('2026-06-15T14:30'));
    expect(iso.startsWith('2026-06-15T14:30:00')).toBe(true);
    expect(iso).toMatch(/[+-]\d{2}:\d{2}$/);
  });

  it('round-trips through the datetime-local input format', () => {
    const iso = toLocalISOString(new Date('2026-06-15T14:30'));
    expect(formatDateForInput(iso)).toBe('2026-06-15T14:30');
  });
});

describe('getRelativeTime', () => {
  const now = new Date('2026-06-15T12:00:00');

  it('labels today, tomorrow, weeks, months, and past days', () => {
    expect(getRelativeTime('2026-06-15T11:00:00', now)).toBe('Today');
    // Legacy Math.ceil treats later the same calendar day as tomorrow.
    expect(getRelativeTime('2026-06-15T18:00:00', now)).toBe('Tomorrow');
    expect(getRelativeTime('2026-06-16T12:00:00', now)).toBe('Tomorrow');
    expect(getRelativeTime('2026-06-18T12:00:00', now)).toBe('In 3 days');
    expect(getRelativeTime('2026-06-22T12:00:00', now)).toBe('In 1 week');
    expect(getRelativeTime('2026-06-29T12:00:00', now)).toBe('In 2 weeks');
    expect(getRelativeTime('2026-08-15T12:00:00', now)).toBe('In 2 months');
    expect(getRelativeTime('2026-06-14T12:00:00', now)).toBe('1 days ago');
  });
});

describe('isPastDate', () => {
  it('compares against the provided clock', () => {
    const now = new Date('2026-06-15T12:00:00');
    expect(isPastDate('2026-06-15T11:00:00', now)).toBe(true);
    expect(isPastDate('2026-06-15T13:00:00', now)).toBe(false);
  });
});
