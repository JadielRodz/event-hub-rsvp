import { expect, test, type Page } from '@playwright/test';

const offline = '99999999-9999-4999-8999-999999999999';
const slow = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

/**
 * Contrast of the used text color against the first opaque background.
 * Also requires the invitation card to be fully opaque. The entrance fade
 * starts at opacity 0, which made error screenshots look blank even when the
 * color value itself was dark.
 */
async function readableText(page: Page, selector: string): Promise<number> {
  return page
    .locator(selector)
    .first()
    .evaluate((element) => {
      function channel(value: number): number {
        const scaled = value / 255;
        return scaled <= 0.04045 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
      }

      function parse(color: string): [number, number, number, number] | null {
        const match = color.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?\s*\)/);
        if (!match) return null;
        return [
          Number(match[1]),
          Number(match[2]),
          Number(match[3]),
          match[4] === undefined ? 1 : Number(match[4]),
        ];
      }

      function luminance(rgb: [number, number, number]): number {
        const [red, green, blue] = rgb.map(channel);
        return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
      }

      const card = element.closest('.evite-card');
      if (card && Number(getComputedStyle(card).opacity) < 0.99) {
        throw new Error('Invitation status card is still fading in');
      }

      const style = getComputedStyle(element);
      const fill = style.getPropertyValue('-webkit-text-fill-color');
      const parsedFill = parse(fill);
      const text = parsedFill && parsedFill[3] !== 0 ? parsedFill : parse(style.color);
      if (!text) throw new Error('Could not read text color');

      let node: Element | null = element;
      let background: [number, number, number] | null = null;
      while (node) {
        const parsed = parse(getComputedStyle(node).backgroundColor);
        if (parsed && parsed[3] > 0.95) {
          background = [parsed[0], parsed[1], parsed[2]];
          break;
        }
        node = node.parentElement;
      }
      if (!background) background = [255, 251, 248];

      const textLum = luminance([text[0], text[1], text[2]]);
      const backgroundLum = luminance(background);
      const lighter = Math.max(textLum, backgroundLum);
      const darker = Math.min(textLum, backgroundLum);
      return (lighter + 0.05) / (darker + 0.05);
    });
}

test('RSVP status messages stay readable on the cream invitation', async ({ page }) => {
  await page.goto('/rsvp.html?token=00000000-0000-4000-8000-000000000000');
  await expect(page.getByRole('heading', { name: /invitation not found/i })).toBeVisible();
  expect(await readableText(page, '.evite-error h2')).toBeGreaterThan(4.5);
  expect(await readableText(page, '.evite-error p')).toBeGreaterThan(4.5);

  await page.goto(`/rsvp.html?token=${offline}`);
  await expect(page.getByRole('heading', { name: /can't reach the service/i })).toBeVisible();
  expect(await readableText(page, '.empty-state h2')).toBeGreaterThan(4.5);
  expect(await readableText(page, '.empty-state p')).toBeGreaterThan(4.5);
  expect(await readableText(page, '.empty-state .btn-primary')).toBeGreaterThan(4.5);

  await page.goto(`/rsvp.html?token=${slow}`);
  await expect(page.getByText(/opening your invitation/i)).toBeVisible();
  expect(await readableText(page, '.evite-loading p')).toBeGreaterThan(4.5);
});
