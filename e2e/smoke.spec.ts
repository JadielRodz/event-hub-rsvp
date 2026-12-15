import { expect, test } from '@playwright/test';

test('host can log in, create an event, add a guest, and open the RSVP', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('host@synathrozo.test');
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: 'Log In' }).click();
  await expect(page.getByRole('heading', { name: 'My Events' })).toBeVisible();

  await page.getByRole('link', { name: 'Create Event' }).first().click();
  await page.getByLabel('Event Title').fill('Playwright Picnic');
  await page.locator('#event-date').fill('2026-09-01T15:00');
  await page.getByLabel('Location').fill('The Park');
  await page.getByRole('button', { name: 'Create Event' }).click();
  await expect(page.getByRole('heading', { name: 'Playwright Picnic' })).toBeVisible();

  await page.getByRole('link', { name: 'Manage Invitations' }).click();
  await page.getByLabel('Guest emails').fill('guest@example.com');
  await page.getByRole('button', { name: 'Add Guests' }).click();
  await expect(page.getByText('guest@example.com')).toBeVisible();

  const share = await page.getByLabel('Shareable RSVP link').inputValue();
  const url = new URL(share);
  await page.goto(`${url.pathname}${url.search}`);
  await expect(page.getByRole('heading', { name: 'Playwright Picnic' })).toBeVisible();
  await page.getByRole('radio', { name: /joyfully accepts/i }).click();
  await page.getByLabel(/your name/i).fill('Guest One');
  await page.getByLabel(/phone number/i).fill('5551112222');
  await page.getByLabel(/^email/i).fill('guest@example.com');
  await page.getByRole('button', { name: /send response/i }).click();
  await expect(page.getByRole('heading', { name: /thank you/i })).toBeVisible();
});
