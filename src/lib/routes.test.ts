import { getRsvpLink, getWalkInLink, isCanonicalGuestLink, mapLegacyLocation } from './routes';

describe('legacy URL mapping', () => {
  it('sends the old pages to the new routes and keeps extra query params', () => {
    expect(mapLegacyLocation('/index.html', '')).toBe('/login');
    expect(mapLegacyLocation('/signup.html', '?next=%2Fdashboard')).toBe(
      '/signup?next=%2Fdashboard',
    );
    expect(mapLegacyLocation('/landing.html', '')).toBe('/');
    expect(mapLegacyLocation('/dashboard.html', '')).toBe('/dashboard');
    expect(mapLegacyLocation('/create-event.html', '')).toBe('/events/new');
    expect(mapLegacyLocation('/event-detail.html', '?id=abc')).toBe('/events/abc');
    expect(mapLegacyLocation('/event-detail.html', '')).toBe('/dashboard');
    expect(mapLegacyLocation('/manage-invitations.html', '?id=abc')).toBe(
      '/events/abc/invitations',
    );
    expect(mapLegacyLocation('/manage-invitations.html', '?event=abc')).toBe(
      '/events/abc/invitations',
    );
    expect(mapLegacyLocation('/rsvp.html', '?token=abc')).toBeNull();
    expect(mapLegacyLocation('/unknown', '')).toBeNull();
  });

  it('keeps the canonical guest link shape used by sent emails', () => {
    const token = '11111111-1111-4111-8111-111111111111';
    expect(getRsvpLink(token)).toBe(`https://synathrozo.com/rsvp.html?token=${token}`);
    expect(getWalkInLink('event-1', 'https://synathrozo.com')).toBe(
      'https://synathrozo.com/rsvp.html?event=event-1',
    );
    expect(isCanonicalGuestLink(getRsvpLink(token))).toBe(true);
    expect(isCanonicalGuestLink('https://synathrozo.com/rsvp?token=' + token)).toBe(false);
    expect(isCanonicalGuestLink(`http://127.0.0.1:5173/rsvp.html?token=${token}`)).toBe(false);
  });
});
