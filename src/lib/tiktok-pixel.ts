// TikTok Pixel events in the browser. The pixel itself is started by the inline script in the page's HTML
// (see pixel-loader.ts), which counts the landing; TikTok's script counts later page changes by itself.

import type { PixelPack } from './meta-pixel';

type TikTokWindow = Window & { ttq?: { track?: (...args: unknown[]) => void } };

/** Fire a TikTok standard event; `eventId` identifies it if the same event is ever sent from the server too. */
export function tiktokTrack(event: 'ViewContent' | 'AddToCart' | 'InitiateCheckout' | 'Purchase', data: Record<string, unknown>, eventId: string): void {
  if (typeof window === 'undefined') return;
  (window as TikTokWindow).ttq?.track?.(event, data, { event_id: eventId });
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
