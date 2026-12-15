import { clampGuestCount, formatPhoneDisplay, formatPhoneInput, isValidPhone } from './phone';

describe('phone helpers', () => {
  it('keeps only digits and accepts 10 to 15 of them', () => {
    expect(isValidPhone('(555) 123-4567')).toBe(true);
    expect(isValidPhone('5551234567')).toBe(true);
    expect(isValidPhone('+1 555 123 4567 89')).toBe(true);
    expect(isValidPhone('555-1234')).toBe(false);
    expect(isValidPhone('1'.repeat(16))).toBe(false);
  });

  it('formats a US number as it is typed and for display', () => {
    expect(formatPhoneInput('5551234567')).toBe('(555) 123-4567');
    expect(formatPhoneDisplay('5551234567')).toBe('(555) 123-4567');
    expect(formatPhoneDisplay(null)).toBe('—');
  });
});

describe('clampGuestCount', () => {
  it('clamps attending guests to 1–20 and stores 0 when declining', () => {
    expect(clampGuestCount(true, 0)).toBe(1);
    expect(clampGuestCount(true, Number.NaN)).toBe(1);
    expect(clampGuestCount(true, 4)).toBe(4);
    expect(clampGuestCount(true, 50)).toBe(20);
    expect(clampGuestCount(false, 8)).toBe(0);
  });
});
