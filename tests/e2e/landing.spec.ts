import { expect, test, type Page } from '@playwright/test';

const META = '1234567890'; // the test server's pixel IDs (scripts/e2e-serve.ts)
const TIKTOK = 'CTESTPIXEL0000000000';

/** What each pixel's base code has queued; Meta's and TikTok's own scripts are stubbed, so nothing leaves the queues. */
const queued = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { fbq?: { queue?: ArrayLike<unknown>[] }; ttq?: unknown[] };
    return {
      meta: (w.fbq?.queue ?? []).map((a) => Array.from(a)),
      tiktok: (w.ttq ?? []).filter(Array.isArray) as unknown[][],
    };
  });

/** A phone on weak data: the page's HTML arrives, the shop's own JavaScript does not. */
async function withoutShopScripts(page: Page): Promise<string[]> {
  const pixelScripts: string[] = [];
  await page.route(/\/_next\/static\/.*\.js/, (r) => r.abort());
  await page.route(/^https:\/\/(connect\.facebook\.net|analytics\.tiktok\.com)\//, (r) => {
    pixelScripts.push(r.request().url());
    return r.fulfill({ contentType: 'application/javascript', body: '' });
  });
  return pixelScripts;
}

// Checkout runs under the strict nonce policy, the others under the static storefront policy.
for (const path of ['/en', '/ar', '/en/products/ibada-one', '/en/checkout']) {
  test(`a visit to ${path} is counted before the shop's own scripts arrive`, async ({ page }) => {
    const pixelScripts = await withoutShopScripts(page);
    await page.goto(`${path}?fbclid=TEST&ttclid=TEST`);
    await expect.poll(() => queued(page)).toEqual({ meta: [['init', META], ['track', 'PageView']], tiktok: [['page']] });
    await expect
      .poll(() => [...pixelScripts].sort())
      .toEqual([
        `https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${TIKTOK}&lib=ttq`,
        'https://connect.facebook.net/en_US/fbevents.js',
      ]);
  });
}
