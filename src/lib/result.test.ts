import { classifyError, displayMessage } from './result';

describe('error display', () => {
  it('turns a failed fetch into a service message and never renders undefined', () => {
    const error = classifyError(new TypeError('Failed to fetch'));
    expect(error.kind).toBe('network');
    expect(error.message).toBe("Can't reach the service right now — try again soon");
    expect(error.message).not.toContain('undefined');
    expect(displayMessage(undefined, 'fallback')).toBe('fallback');
    expect(displayMessage('undefined', 'fallback')).toBe('fallback');
    expect(classifyError({ code: 'PGRST116', message: 'row missing' }).kind).toBe('not_found');
    expect(classifyError({ code: 'not-found', message: 'missing' }).kind).toBe('not_found');
    expect(classifyError({ code: 'auth/invalid-credential', message: 'bad' }).message).toBe(
      'Invalid login credentials',
    );
    expect(classifyError({ code: 'auth/network-request-failed', message: 'offline' }).kind).toBe(
      'network',
    );
    expect(
      classifyError({ code: 'permission-denied', message: 'Missing or insufficient permissions.' })
        .kind,
    ).toBe('auth');
    expect(classifyError(new Error('Firebase web config is missing.')).kind).toBe('unknown');
  });
});
