import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const out = 'docs/screenshots';
mkdirSync(out, { recursive: true });

const shabby = '11111111-1111-4111-8111-111111111111';
const modern = '22222222-2222-4222-8222-222222222222';
const garden = '33333333-3333-4333-8333-333333333333';
const classic = '44444444-4444-4444-8444-444444444444';
const custom = '55555555-5555-4555-8555-555555555555';
const accepted = '66666666-6666-4666-8666-666666666666';
const offline = '99999999-9999-4999-8999-999999999999';
const slow = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const emptyEvent = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000007';
const shabbyEvent = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001';

async function shot(page: Page, name: string, width: number) {
  await page.setViewportSize({ width, height: width < 700 ? 900 : 1100 });
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
}

test('capture mock-mode screenshots', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /beautiful invitations/i })).toBeVisible();
  await shot(page, 'landing-desktop', 1280);
  await shot(page, 'landing-mobile', 390);

  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Welcome Back' })).toBeVisible();
  await shot(page, 'login-desktop', 1280);
  await shot(page, 'login-mobile', 390);

  await page.evaluate(() => sessionStorage.setItem('synathrozo.mock.offline', '1'));
  await page.goto('/login');
  await page.getByLabel('Email').fill('host@synathrozo.test');
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: 'Log In' }).click();
  await expect(page.getByText(/can't reach the service right now/i)).toBeVisible();
  await shot(page, 'login-unreachable', 1280);
  await page.evaluate(() => sessionStorage.removeItem('synathrozo.mock.offline'));

  await page.goto('/signup');
  await page.getByLabel('Full Name').fill('Empty Host');
  await page.getByLabel('Email').fill('empty@synathrozo.test');
  await page.getByLabel(/^Password/).fill('password123');
  await page.getByLabel('Confirm Password').fill('password123');
  await page.getByRole('button', { name: 'Create Account' }).click();
  await expect(page.getByRole('heading', { name: 'No events yet' })).toBeVisible();
  await shot(page, 'dashboard-empty', 1280);

  await page.getByRole('button', { name: 'Logout' }).click();
  await page.goto('/login');
  await page.getByLabel('Email').fill('host@synathrozo.test');
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: 'Log In' }).click();
  await expect(page.getByRole('heading', { name: 'My Events' })).toBeVisible();
  await shot(page, 'dashboard-desktop', 1280);
  await shot(page, 'dashboard-mobile', 390);

  await page.goto('/events/new');
  await expect(page.getByRole('heading', { name: 'Create New Event' })).toBeVisible();
  await shot(page, 'create-desktop', 1280);
  await shot(page, 'create-mobile', 390);

  await page.goto(`/events/${shabbyEvent}`);
  await expect(page.getByRole('heading', { name: /garden shower/i })).toBeVisible();
  await shot(page, 'detail-desktop', 1280);
  await shot(page, 'detail-mobile', 390);

  await page.goto(`/events/${shabbyEvent}/invitations`);
  await expect(page.getByRole('heading', { name: /invitations/i })).toBeVisible();
  await shot(page, 'manage-desktop', 1280);
  await shot(page, 'manage-mobile', 390);

  await page.goto(`/events/${emptyEvent}/invitations`);
  await expect(page.getByText(/no guests invited yet/i)).toBeVisible();
  await shot(page, 'manage-empty', 1280);

  const skins: Array<[string, string]> = [
    [shabby, 'rsvp-shabby'],
    [modern, 'rsvp-modern'],
    [garden, 'rsvp-garden'],
    [classic, 'rsvp-classic'],
    [custom, 'rsvp-custom'],
  ];
  for (const [token, name] of skins) {
    await page.goto(`/rsvp.html?token=${token}`);
    await expect(page.getByRole('button', { name: /send response/i })).toBeVisible();
    await shot(page, `${name}-desktop`, 1280);
    await shot(page, `${name}-mobile`, 390);
  }

  await page.goto(`/rsvp.html?token=${accepted}`);
  await expect(page.getByRole('heading', { name: /you're attending/i })).toBeVisible();
  await shot(page, 'rsvp-already-responded', 390);

  await page.goto(`/rsvp.html?token=${slow}`);
  await expect(page.getByText(/opening your invitation/i)).toBeVisible();
  await shot(page, 'rsvp-loading', 390);

  await page.goto('/rsvp.html?token=00000000-0000-4000-8000-000000000000');
  await expect(page.getByRole('heading', { name: /invitation not found/i })).toBeVisible();
  await shot(page, 'rsvp-not-found', 390);

  await page.goto(`/rsvp.html?token=${offline}`);
  await expect(page.getByRole('heading', { name: /can't reach the service/i })).toBeVisible();
  await shot(page, 'rsvp-unreachable', 390);

  await page.goto('/no-such-page');
  await expect(page.getByRole('heading', { name: /page not found/i })).toBeVisible();
  await shot(page, 'not-found', 1280);
});
