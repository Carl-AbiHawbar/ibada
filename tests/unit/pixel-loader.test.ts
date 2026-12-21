import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import { pixelLoaderScript, scriptHash } from '@/lib/pixel-loader';

/** Runs the loader in a stand-in window and returns that window and the scripts it added. */
function run(code: string) {
  const added: { src?: string; async?: boolean }[] = [];
  const w: Record<string, unknown> = {};
  const d = { createElement: () => ({}), head: { appendChild: (s: { src?: string }) => added.push(s) } };
  new Function('window', 'document', code)(w, d);
  return { w, added };
}

test('both pixels are started and the page view is queued, with no other code needed', () => {
  const { w, added } = run(pixelLoaderScript({ metaId: '12345', tiktokId: 'CTESTPIXEL0000000000' })!);
  expect((w.fbq as { queue: ArrayLike<unknown>[] }).queue.map((a) => Array.from(a))).toEqual([['init', '12345'], ['track', 'PageView']]);
  expect(Array.from(w.ttq as unknown[])).toEqual([['page']]);
  expect(added).toEqual([
    { async: true, src: 'https://connect.facebook.net/en_US/fbevents.js' },
    { async: true, src: 'https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=CTESTPIXEL0000000000&lib=ttq' },
  ]);
});

test('a pixel that is switched off is left out; with both off there is no script', () => {
  const metaOnly = run(pixelLoaderScript({ metaId: '12345', tiktokId: null })!);
  expect('ttq' in metaOnly.w).toBe(false);
  expect(metaOnly.added).toHaveLength(1);
  const tiktokOnly = run(pixelLoaderScript({ metaId: null, tiktokId: 'CTESTPIXEL0000000000' })!);
  expect('fbq' in tiktokOnly.w).toBe(false);
  expect(tiktokOnly.added).toHaveLength(1);
  expect(pixelLoaderScript({ metaId: null, tiktokId: null })).toBeNull();
});

test('later calls join the same queues until the real scripts take over', () => {
  const { w } = run(pixelLoaderScript({ metaId: '12345', tiktokId: 'CTESTPIXEL0000000000' })!);
  const fbq = w.fbq as ((...a: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue: unknown[] };
  const sent: unknown[][] = [];
  fbq.callMethod = (...a) => sent.push(a);
  fbq('track', 'AddToCart');
  expect(sent).toEqual([['track', 'AddToCart']]);
  expect(fbq.queue).toHaveLength(2);
  (w.ttq as { track: (...a: unknown[]) => void }).track('AddToCart', { value: 1 }, { event_id: 'x' });
  expect((w.ttq as unknown[])[1]).toEqual(['track', 'AddToCart', { value: 1 }, { event_id: 'x' }]);
});

test('the security policy hash is the SHA-256 of the exact script text', () => {
  const code = pixelLoaderScript({ metaId: '12345', tiktokId: null })!;
  expect(scriptHash(code)).toBe(`sha256-${createHash('sha256').update(code, 'utf8').digest('base64')}`);
  expect(code).not.toMatch(/[\r\n]|<\/script/i); // what the browser hashes must be what we hashed
});
