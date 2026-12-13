// TikTok Pixel in the browser: TikTok's own base code (the ttq queue and events.js), started by our bundle
// so the strict CSP needs no inline script. The Meta Pixel is wired the same way in meta-pixel.ts.

import type { PixelPack } from './meta-pixel';

type TtqArgs = [string, ...unknown[]];
type Ttq = unknown[] & {
  _i?: Record<string, unknown[] & { _u?: string }>;
  _t?: Record<string, number>;
  _o?: Record<string, unknown>;
  instance?: (pixelId: string) => unknown[];
  page?: () => void;
  track?: (...args: unknown[]) => void;
};
type TikTokWindow = Window & { TiktokAnalyticsObject?: string; ttq?: Ttq };

const SCRIPT_URL = 'https://analytics.tiktok.com/i18n/pixel/events.js';
const METHODS = [
  'page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group',
  'enableCookie', 'disableCookie', 'holdConsent', 'revokeConsent', 'grantConsent',
]; // prettier-ignore
const MAX_PENDING = 50;

let started = false;
// Events fired before the pixel starts (child effects run before the layout's) wait here, in order.
const pending: TtqArgs[] = [];

/** TikTok's base code: each method queues its call until events.js takes over, then events.js is loaded. */
function loadTtq(w: TikTokWindow, pixelId: string): Ttq {
  w.TiktokAnalyticsObject = 'ttq';
  const ttq: Ttq = (w.ttq = w.ttq ?? ([] as unknown[] as Ttq));
  const defer = (target: unknown[]) => {
    for (const method of METHODS) {
      (target as unknown as Record<string, unknown>)[method] = (...args: unknown[]) => void target.push([method, ...args]);
    }
  };
  defer(ttq);
  ttq.instance = (id) => {
    const queue = ttq._i?.[id] ?? [];
    defer(queue);
    return queue;
  };
  ttq._i = { ...ttq._i, [pixelId]: Object.assign([] as unknown[], { _u: SCRIPT_URL }) };
  ttq._t = { ...ttq._t, [pixelId]: Date.now() };
  ttq._o = { ...ttq._o, [pixelId]: {} };
  const script = w.document.createElement('script');
  script.async = true;
  script.src = `${SCRIPT_URL}?sdkid=${pixelId}&lib=ttq`;
  w.document.head.appendChild(script);
  return ttq;
}

/**
 * Start the pixel, count the page view and send what was fired before it started.
 * Only the first page is counted here: TikTok's script watches the browser history and counts later ones itself.
 */
export function startTikTokPixel(pixelId: string): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  const ttq = loadTtq(window as TikTokWindow, pixelId);
  ttq.page?.();
  for (const [, ...args] of pending.splice(0)) ttq.track?.(...args);
}

/** Fire a TikTok standard event; `eventId` identifies it if the same event is ever sent from the server too. */
export function tiktokTrack(event: 'ViewContent' | 'AddToCart' | 'InitiateCheckout' | 'Purchase', data: Record<string, unknown>, eventId: string): void {
  if (typeof window === 'undefined') return;
  const args: TtqArgs = ['track', event, data, { event_id: eventId }];
  if (!started) {
    if (pending.length < MAX_PENDING) pending.push(args);
    return;
  }
  (window as TikTokWindow).ttq?.track?.(...args.slice(1));
}

const usd = (cents: number) => Math.round(cents) / 100;

/** ViewContent and AddToCart: one pack, its unit price and the value for the quantity. */
export function tiktokPackParams(pack: PixelPack, quantity = 1) {
  return {
    contents: [{ content_id: pack.id, content_type: 'product', content_name: pack.name, quantity, price: usd(pack.priceCents) }],
    value: usd(pack.priceCents * quantity),
    currency: 'USD',
  };
}

/** InitiateCheckout and Purchase: every pack and the order total. Packs deleted since have no ID to send. */
export function tiktokOrderParams(lines: { bundleId: string | null; quantity: number }[], totalCents: number) {
  return {
    contents: lines.flatMap((l) => (l.bundleId === null ? [] : [{ content_id: l.bundleId, content_type: 'product', quantity: l.quantity }])),
    value: usd(totalCents),
    currency: 'USD',
  };
}
