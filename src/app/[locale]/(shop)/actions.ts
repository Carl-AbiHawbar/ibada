'use server';

import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { z } from 'zod';
import { cartLineSchema } from '@/lib/cart-schema';
import { MAX_CART_LINES } from '@/lib/cart-types';
import { quoteCart, suggestUpgrade, type CartQuote, type UpgradeSuggestion } from '@/server/catalog';
import { hashIp } from '@/server/crypto';
import { getDb } from '@/server/db/client';
import { computeTotals, evaluateDiscount, type DiscountReason } from '@/server/discounts';
import { invalidate, TAGS } from '@/server/next/cache';
import { setOrderCookie } from '@/server/next/order-cookie';
import { getEnv, metaPixelId } from '@/env';
import { browserEvent, loadEventOrders, purchaseEvent, sendToMeta } from '@/server/meta/events';
import { requestAttribution, requestIp, requestSessionId } from '@/server/next/request';
import { trackOrder, type TrackView } from '@/server/orders/manage';
import { placeOrder, type PlaceOrderResult } from '@/server/orders/place-order';
import { newOrderPayload, notifyAdmins } from '@/server/push';
import { hitLimit } from '@/server/rate-limit';
import { listVisibleReviews, type ReviewView } from '@/server/reviews';
import { getSettings } from '@/server/settings';
import { verifyTurnstile } from '@/server/turnstile';

const loadMoreSchema = z.object({ productId: z.uuid(), offset: z.int().min(0).max(1000) });

export async function loadMoreReviewsAction(productId: string, offset: number): Promise<ReviewView[]> {
  const parsed = loadMoreSchema.safeParse({ productId, offset });
  if (!parsed.success) return [];
  return listVisibleReviews(getDb(), parsed.data.productId, { limit: 6, offset: parsed.data.offset });
}

export type CartQuoteResult = CartQuote & {
  deliveryCents: number;
  totalCents: number;
  upgrade: UpgradeSuggestion | null;
};

const EMPTY: CartQuoteResult = {
  lines: [],
  removed: [],
  subtotalCents: 0,
  deliveryCents: 0,
  totalCents: 0,
  upgrade: null,
};
const linesSchema = z.array(cartLineSchema).max(MAX_CART_LINES);

/** Current prices for the browser's cart; unknown or unavailable lines come back in `removed`. */
export async function quoteCartAction(lines: unknown): Promise<CartQuoteResult> {
  const parsed = linesSchema.safeParse(lines);
  if (!parsed.success || parsed.data.length === 0) return EMPTY;
  const db = getDb();
  const [quote, settings] = await Promise.all([quoteCart(db, parsed.data), getSettings(db)]);
  if (quote.lines.length === 0) return { ...EMPTY, removed: quote.removed };
  const totals = computeTotals({ subtotalCents: quote.subtotalCents, discountCents: 0, settings });
  const upgrade = await suggestUpgrade(db, quote.lines);
  return { ...quote, deliveryCents: totals.deliveryCents, totalCents: totals.totalCents, upgrade };
}

export type DiscountPreview =
  | { ok: true; code: string; subtotalCents: number; discountCents: number; deliveryCents: number; totalCents: number }
  | { ok: false; reason: DiscountReason | 'rate_limited' };

/** Preview a discount code on the current cart (the order re-checks it on submit). */
export async function applyDiscountAction(a: { code: string; lines: unknown }): Promise<DiscountPreview> {
  const code = z.string().trim().min(1).max(32).safeParse(a.code);
  const lines = linesSchema.min(1).safeParse(a.lines);
  if (!code.success || !lines.success) return { ok: false, reason: 'not_found' };
  const db = getDb();
  const limit = await hitLimit(db, `discount:ip:${hashIp(await requestIp())}`, 20, 600);
  if (!limit.allowed) return { ok: false, reason: 'rate_limited' };

  const [quote, settings] = await Promise.all([quoteCart(db, lines.data), getSettings(db)]);
  const d = await evaluateDiscount(db, { code: code.data, subtotalCents: quote.subtotalCents, phone: null, now: new Date() });
  if (!d.ok) return d;
  const totals = computeTotals({ subtotalCents: quote.subtotalCents, discountCents: d.amountCents, settings });
  return { ok: true, code: d.code, ...totals };
}

export type PlaceOrderFailure = Extract<PlaceOrderResult, { ok: false }>;

/** Place the order; on success sets the confirmation cookie and redirects to the thank-you page. */
export async function placeOrderAction(input: unknown): Promise<PlaceOrderFailure> {
  const db = getDb();
  const [ip, sessionId, attribution] = await Promise.all([requestIp(), requestSessionId(), requestAttribution()]);
  const now = new Date();
  const result = await placeOrder(db, input, {
    ip,
    sessionId,
    attribution,
    now,
    verifyTurnstile,
    // Push to admin phones after the customer's response is sent.
    notify: async (notice) => {
      after(async () => {
        await notifyAdmins(db, newOrderPayload(notice)).catch((err) => console.error('push failed', err));
      });
    },
  });
  if (!result.ok) return result;

  if (result.stockCrossedZero) invalidate(TAGS.catalog);
  // Meta Conversions API Purchase (same event ID as the thank-you page), after the response is sent.
  const placedId = result.orderId;
  after(async () => {
    const [o] = await loadEventOrders(db, [placedId]);
    if (o) await sendToMeta([purchaseEvent(o, { ip, siteUrl: getEnv().SITE_URL, now })]);
  });
  await setOrderCookie(result.orderId);
  const locale = (input as { locale?: unknown } | null)?.locale === 'ar' ? 'ar' : 'en';
  redirect(`/${locale}/order/${result.orderNumber}`);
}

export type TrackResult = { ok: true; order: TrackView } | { ok: false; error: 'not_found' | 'captcha' | 'rate_limited' };

export async function trackOrderAction(a: { number: string; phone: string; turnstileToken: string }): Promise<TrackResult> {
  const db = getDb();
  const ip = await requestIp();
  if (!(await verifyTurnstile(String(a.turnstileToken ?? ''), ip))) return { ok: false, error: 'captcha' };
  const limit = await hitLimit(db, `track:ip:${hashIp(ip)}`, 10, 600);
  if (!limit.allowed) return { ok: false, error: 'rate_limited' };
  const number = Number(String(a.number ?? '').replace(/[^\d]/g, ''));
  const order = await trackOrder(db, { number, phone: String(a.phone ?? '').slice(0, 40) });
  return order ? { ok: true, order } : { ok: false, error: 'not_found' };
}

const browserEventSchema = z
  .object({
    name: z.enum(['ViewContent', 'AddToCart', 'InitiateCheckout']),
    eventId: z.string().regex(/^(view|cart|checkout)-[0-9a-f-]{36}$/),
    locale: z.enum(['en', 'ar']),
    path: z.string().max(200).regex(/^\/[^/]/),
    lines: z.array(cartLineSchema).min(1).max(MAX_CART_LINES),
  })
  .refine((e) => e.eventId.startsWith({ ViewContent: 'view-', AddToCart: 'cart-', InitiateCheckout: 'checkout-' }[e.name]));

/**
 * Conversions API copy of a pixel event (same event ID, so Meta counts it once). Values are priced on the
 * server: the goods for ViewContent/AddToCart, the order total for InitiateCheckout. Rate-limited per visitor.
 */
export async function trackBrowserEventAction(input: unknown): Promise<void> {
  const env = getEnv();
  if (!env.META_CAPI_TOKEN || !metaPixelId(env)) return;
  const parsed = browserEventSchema.safeParse(input);
  if (!parsed.success) return;
  const e = parsed.data;
  const db = getDb();
  const [ip, attribution] = await Promise.all([requestIp(), requestAttribution()]);
  if (!(await hitLimit(db, `capi:browser:${hashIp(ip)}`, 120, 3600)).allowed) return;
  const quote = await quoteCartAction(e.lines);
  if (quote.lines.length === 0) return;
  const now = new Date();
  after(() =>
    sendToMeta([
      browserEvent({
        name: e.name,
        eventId: e.eventId,
        lines: quote.lines.map((l) => ({ bundleId: l.bundleId, quantity: l.quantity })),
        valueCents: e.name === 'InitiateCheckout' ? quote.totalCents : quote.subtotalCents,
        sourceUrl: `${env.SITE_URL}${e.path}`,
        ip,
        attribution,
        now,
      }),
    ]).then(() => undefined),
  );
}
