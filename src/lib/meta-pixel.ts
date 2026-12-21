// Meta Pixel events in the browser, with the data the ad agency's brief asks for.
// The pixel itself is started by the inline script in the page's HTML (see pixel-loader.ts).

type PixelWindow = Window & { fbq?: (...args: unknown[]) => void };

let countedPath: string | null = null;

/** Count client-side page changes; the page the visitor landed on was already counted by the inline script. */
export function metaPageView(pathname: string): void {
  const landing = countedPath === null;
  if (countedPath === pathname) return;
  countedPath = pathname;
  if (!landing) metaTrack('PageView');
}

/** Fire a standard event; `eventId` lets Meta match it with the same event sent by the server. */
export function metaTrack(event: string, data?: Record<string, unknown>, eventId?: string): void {
  if (typeof window === 'undefined') return;
  (window as PixelWindow).fbq?.('track', event, ...(data ? [data] : eventId ? [{}] : []), ...(eventId ? [{ eventID: eventId }] : []));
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
