import { expect, test, type Page } from '@playwright/test';
import { placeStorefrontOrder, randomPhone } from './helpers';

const PIXEL = 'CTESTPIXEL0000000000'; // the test server's pixel ID (scripts/e2e-serve.ts)

/** Every ttq call so far: TikTok's script is stubbed, so the base code's queue keeps them all. */
const calls = (page: Page) =>
  page.evaluate(() =>
    ((window as unknown as { ttq?: unknown[] }).ttq ?? []).filter(Array.isArray).map((a) => JSON.parse(JSON.stringify(a)) as unknown[]),
  );
const named = async (page: Page, event: string) =>
  (await calls(page)).filter((c) => c[0] === 'track' && c[1] === event) as [string, string, Record<string, unknown>, Record<string, unknown>][];
const pageViews = async (page: Page) => (await calls(page)).filter((c) => c[0] === 'page');

const scripts: string[] = [];
test.beforeEach(async ({ context }) => {
  scripts.length = 0;
  await context.route('https://analytics.tiktok.com/**', (r) => {
    scripts.push(r.request().url());
    return r.fulfill({ contentType: 'application/javascript', body: '' });
  });
});

test('the TikTok pixel loads once and sends the page view, product view and add to cart', async ({ page }) => {
  await page.goto('/en');
  await expect.poll(() => pageViews(page)).toHaveLength(1);
  await expect.poll(() => scripts).toEqual([`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${PIXEL}&lib=ttq`]);

  const [view] = await named(page, 'ViewContent');
  expect(view?.[2]).toMatchObject({
    contents: [{ content_type: 'product', content_name: 'Single Room Protection', quantity: 1, price: 19.99 }],
    value: 19.99,
    currency: 'USD',
  });
  expect(view?.[3]).toEqual({ event_id: expect.stringMatching(/^view-[0-9a-f-]{36}$/) });

  await page.getByRole('button', { name: 'ADD TO CART' }).first().click();
  await expect.poll(() => named(page, 'AddToCart')).toHaveLength(1);
  expect((await named(page, 'AddToCart'))[0]?.[2]).toMatchObject({ value: 19.99, currency: 'USD' });
});

test('a page change without a reload is left to TikTok, which counts it by itself', async ({ page }) => {
  await page.goto('/en');
  await expect.poll(() => pageViews(page)).toHaveLength(1);
  await page.getByRole('link', { name: 'Shop' }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/en\/shop$/);
  await page.waitForTimeout(500);
  expect(await pageViews(page)).toHaveLength(1);
});

test('checkout and purchase carry the order value, and a sale is counted once', async ({ page }) => {
  const number = await placeStorefrontOrder(page, 'TikTok Buyer', randomPhone('70'));
  expect((await named(page, 'InitiateCheckout'))[0]?.[2]).toMatchObject({ value: 19.99, currency: 'USD' });

  await expect.poll(() => named(page, 'Purchase')).toHaveLength(1);
  const [purchase] = await named(page, 'Purchase');
  expect(purchase?.[2]).toMatchObject({ contents: [{ content_type: 'product', quantity: 1 }], value: 19.99, currency: 'USD' });
  expect(purchase?.[3]).toEqual({ event_id: `order-${number}` });

  // Reloading the thank-you page does not count the sale twice.
  await page.reload();
  await expect.poll(() => pageViews(page)).toHaveLength(1);
  await page.waitForTimeout(500);
  expect(await named(page, 'Purchase')).toHaveLength(0);
});

test('the Arabic site has the TikTok pixel too, and the admin does not', async ({ page }) => {
  await page.goto('/ar');
  await expect.poll(() => pageViews(page)).toHaveLength(1);
  await page.goto('/admin/login');
  await expect(page.getByLabel('Email')).toBeVisible();
  expect(await page.evaluate(() => 'ttq' in window)).toBe(false);
});
