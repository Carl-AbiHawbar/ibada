import { expect, test, type Page } from '@playwright/test';
import { placeStorefrontOrder, randomPhone } from './helpers';

const PIXEL = '1234567890'; // the test server's pixel ID (scripts/e2e-serve.ts)

/** Every fbq call so far: Meta's script is stubbed, so the base code's queue keeps them all. */
const calls = (page: Page) =>
  page.evaluate(() => ((window as unknown as { fbq?: { queue?: unknown[][] } }).fbq?.queue ?? []).map((a) => JSON.parse(JSON.stringify(Array.from(a)))));
const named = async (page: Page, event: string) => (await calls(page)).filter((c) => c[0] === 'track' && c[1] === event);

test.beforeEach(async ({ context }) => {
  await context.route('https://connect.facebook.net/**', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await context.route('https://www.facebook.com/**', (r) => r.fulfill({ status: 204 }));
  // The free-delivery popup is covered by its own spec.
  await context.addInitScript(() => localStorage.setItem('ibada:free-delivery-popup', '1'));
});

test('the pixel starts with the dataset and counts page views, the product view and add to cart', async ({ page }) => {
  await page.goto('/en');
  await expect.poll(async () => (await calls(page))[0]).toEqual(['init', PIXEL]);
  await expect.poll(() => named(page, 'PageView')).toHaveLength(1);
  const [view] = await named(page, 'ViewContent');
  expect(view?.[2]).toMatchObject({ content_type: 'product', value: 19.99, currency: 'USD', content_name: 'Single Room Protection' });
  expect(view?.[2].content_ids).toHaveLength(1);
  // Event IDs shared with the Conversions API copies.
  expect(view?.[3]).toEqual({ eventID: expect.stringMatching(/^view-[0-9a-f-]{36}$/) });

  await page.getByRole('button', { name: 'ADD TO CART' }).first().click();
  await expect.poll(() => named(page, 'AddToCart')).toHaveLength(1);
  expect((await named(page, 'AddToCart'))[0]?.[2]).toMatchObject({ value: 19.99, num_items: 1, currency: 'USD' });
  expect((await named(page, 'AddToCart'))[0]?.[3]).toEqual({ eventID: expect.stringMatching(/^cart-[0-9a-f-]{36}$/) });

  // A page change without a reload is a page view too.
  await page.keyboard.press('Escape');
  await page.goto('/en'); // full load resets the queue; then navigate client-side
  await page.getByRole('link', { name: 'Shop' }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/en\/shop$/);
  await expect.poll(() => named(page, 'PageView')).toHaveLength(2);
});

test('checkout and purchase carry the value, items and a purchase event ID', async ({ page }) => {
  const number = await placeStorefrontOrder(page, 'Pixel Buyer', randomPhone('70'));
  const [checkout] = await named(page, 'InitiateCheckout');
  expect(checkout?.[2]).toMatchObject({ value: 19.99, num_items: 1, currency: 'USD', content_type: 'product' });
  expect(checkout?.[3]).toMatchObject({ eventID: expect.stringMatching(/^checkout-/) });

  await expect.poll(() => named(page, 'Purchase')).toHaveLength(1);
  const [purchase] = await named(page, 'Purchase');
  expect(purchase?.[2]).toMatchObject({ value: 19.99, num_items: 1, currency: 'USD', content_type: 'product' });
  expect(purchase?.[2].content_ids).toHaveLength(1);
  expect(purchase?.[3]).toEqual({ eventID: `order-${number}` });

  // Reloading the thank-you page does not count the sale twice.
  await page.reload();
  await expect.poll(async () => (await calls(page))[0]).toEqual(['init', PIXEL]);
  await page.waitForTimeout(500);
  expect(await named(page, 'Purchase')).toHaveLength(0);
});

test('the Arabic site has the pixel too, and no-JavaScript browsers get the image pixel', async ({ page }) => {
  await page.goto('/ar');
  await expect.poll(async () => (await calls(page))[0]).toEqual(['init', PIXEL]);
  await expect.poll(() => named(page, 'PageView')).toHaveLength(1);
  const noscript = await page.locator('noscript').allTextContents();
  expect(noscript.some((t) => t.includes(`tr?id=${PIXEL}&`) && t.includes('ev=PageView'))).toBe(true);
});

test('pages carry the Meta domain-verification tag for ibadashop.com', async ({ page }) => {
  for (const path of ['/en', '/ar']) {
    await page.goto(path);
    await expect(page.locator('meta[name="facebook-domain-verification"]')).toHaveAttribute('content', '3l8bb2zmi9v6x02q5wwuvqti2c1snu');
  }
});

test('the catalog feed lists every pack under the ID the pixel sends', async ({ page, request }) => {
  const res = await request.get('/meta/catalog.csv', { maxRedirects: 0 });
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('text/csv');
  const csv = await res.text();
  expect(csv.split('\n')[0]).toBe('"id","title","description","availability","condition","price","sale_price","link","image_link","brand"');
  expect(csv).toContain('"19.99 USD"');

  await page.goto('/en');
  await expect.poll(() => named(page, 'ViewContent')).toHaveLength(1);
  const [id] = (await named(page, 'ViewContent'))[0]![2].content_ids;
  expect(csv).toContain(`"${id}","IBADA ONE - Single Room Protection"`);
});
