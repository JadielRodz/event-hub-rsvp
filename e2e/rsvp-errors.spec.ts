import { expect, test } from '@playwright/test';

const denied = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const config = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const offline = '99999999-9999-4999-8999-999999999999';

test('guest RSVP distinguishes a missing invitation from a service failure', async ({ page }) => {
  await page.goto('/rsvp.html');
  await expect(page.getByRole('heading', { name: 'Invitation Not Found' })).toBeVisible();
  await expect(page.getByText(/\bundefined\b/)).toHaveCount(0);

  await page.goto('/rsvp.html?token=00000000-0000-4000-8000-000000000000');
  await expect(page.getByRole('heading', { name: 'Invitation Not Found' })).toBeVisible();
  await expect(page.getByText(/\bundefined\b/)).toHaveCount(0);

  await page.goto('/rsvp.html?event=00000000-0000-4000-8000-000000000099');
  await expect(page.getByRole('heading', { name: 'Invitation Not Found' })).toBeVisible();

  for (const token of [offline, denied, config]) {
    await page.goto(`/rsvp.html?token=${token}`);
    await expect(
      page.getByRole('heading', { name: /can't reach the service right now/i }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Invitation Not Found' })).toHaveCount(0);
    await expect(page.getByText(/\bundefined\b/)).toHaveCount(0);
  }
});
