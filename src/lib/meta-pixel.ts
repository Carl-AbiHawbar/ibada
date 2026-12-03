// Meta Pixel in the browser: Meta's own loader (the base code's stub and fbevents.js), started by our bundle
// so the strict CSP needs no inline script, plus the event data the ad agency's brief asks for.

type FbqArgs = [string, ...unknown[]];
type Fbq = ((...args: FbqArgs) => void) & { queue?: unknown[]; callMethod?: (...args: unknown[]) => void };
type PixelWindow = Window & { fbq?: Fbq; _fbq?: Fbq };

const SCRIPT_URL = 'https://connect.facebook.net/en_US/fbevents.js';
const MAX_PENDING = 50;

let started = false;
// Events fired before the pixel starts (child effects run before the layout's) wait here, in order.
const pending: FbqArgs[] = [];

/** Meta's base code, minus the inline script: defines the fbq queue and loads fbevents.js once. */
function loadFbq(w: PixelWindow): Fbq {
  if (w.fbq) return w.fbq;
  const n = function (...args: unknown[]) {
    if (n.callMethod) n.callMethod(...args);
    else n.queue.push(args);
  } as Fbq & { queue: unknown[]; push: unknown; loaded: boolean; version: string };
  if (!w._fbq) w._fbq = n;
  n.push = n;
  n.loaded = true;
  n.version = '2.0';
  n.queue = [];
  w.fbq = n;
  const script = w.document.createElement('script');
  script.async = true;
  script.src = SCRIPT_URL;
  w.document.head.appendChild(script);
  return n;
}

/** Start the pixel with IBADA's dataset ID and send what was fired before it started. */
export function startMetaPixel(pixelId: string): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  const fbq = loadFbq(window as PixelWindow);
  fbq('init', pixelId);
  for (const args of pending.splice(0)) fbq(...args);
}

/** Fire a standard event; `eventId` lets Meta match it with the same event sent by the server. */
export function metaTrack(event: string, data?: Record<string, unknown>, eventId?: string): void {
  if (typeof window === 'undefined') return;
  const args: FbqArgs = ['track', event, ...(data ? [data] : eventId ? [{}] : []), ...(eventId ? [{ eventID: eventId }] : [])];
  if (!started) {
    if (pending.length < MAX_PENDING) pending.push(args);
    return;
  }
  (window as PixelWindow).fbq?.(...args);
}

const usd = (cents: number) => Math.round(cents) / 100;

export type PixelPack = { id: string; name: string; priceCents: number };

export function viewContentParams(pack: PixelPack) {
  return { content_ids: [pack.id], content_name: pack.name, content_type: 'product', value: usd(pack.priceCents), currency: 'USD' };
}

export function addToCartParams(pack: PixelPack, quantity: number) {
  return {
    content_ids: [pack.id],
    content_name: pack.name,
    content_type: 'product',
    contents: [{ id: pack.id, quantity }],
    num_items: quantity,
    value: usd(pack.priceCents * quantity),
    currency: 'USD',
  };
}

/** InitiateCheckout and Purchase: every pack once, the total and the number of items. */
export function orderParams(lines: { bundleId: string | null; quantity: number }[], totalCents: number) {
  const known = lines.filter((l): l is { bundleId: string; quantity: number } => l.bundleId !== null);
  return {
    content_ids: [...new Set(known.map((l) => l.bundleId))],
    contents: known.map((l) => ({ id: l.bundleId, quantity: l.quantity })),
    content_type: 'product',
    num_items: lines.reduce((n, l) => n + l.quantity, 0),
    value: usd(totalCents),
    currency: 'USD',
  };
}

/** Event ID shared by the browser and server Purchase events for one order. */
export const purchaseEventId = (orderNumber: number) => `order-${orderNumber}`;
