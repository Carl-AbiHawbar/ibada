// Conversions API events built from checkouts, orders and admin status changes.
import { inArray } from 'drizzle-orm';
import { getEnv, metaPixelId } from '@/env';
import { purchaseEventId } from '@/lib/meta-pixel';
import type { OrderStatus } from '@/lib/order-status';
import type { Db } from '../db/client';
import { orderItems, orders } from '../db/schema';
import type { OrderAttribution } from '../orders/place-order';
import { capiUserData, orderCustomData, sendCapiEvents, type CapiEvent, type CapiResult } from './capi';

/** What the server events need from an order. */
export type EventOrder = {
  number: number;
  status: OrderStatus;
  locale: 'en' | 'ar';
  name: string;
  phone: string;
  customerId: string;
  totalCents: number;
  metaFbp: string | null;
  metaFbc: string | null;
  userAgent: string | null;
  lines: { bundleId: string | null; quantity: number }[];
};

const unix = (d: Date) => Math.floor(d.getTime() / 1000);

/** Server copy of the thank-you page's Purchase: same event ID, plus the hashed phone and name. */
export function purchaseEvent(o: EventOrder, a: { ip: string | null; siteUrl: string; now: Date }): CapiEvent {
  return {
    event_name: 'Purchase',
    event_time: unix(a.now),
    event_id: purchaseEventId(o.number),
    action_source: 'website',
    event_source_url: `${a.siteUrl}/${o.locale}/order/${o.number}`,
    user_data: capiUserData({
      phone: o.phone,
      name: o.name,
      customerId: o.customerId,
      fbp: o.metaFbp,
      fbc: o.metaFbc,
      ip: a.ip,
      userAgent: o.userAgent,
    }),
    custom_data: orderCustomData(o.lines, o.totalCents, o.number),
  };
}

export type BrowserEventName = 'ViewContent' | 'AddToCart' | 'InitiateCheckout';

/** Server copy of a pixel event fired before the customer gives details (no phone or name yet). */
export function browserEvent(a: {
  name: BrowserEventName;
  eventId: string;
  lines: { bundleId: string | null; quantity: number }[];
  valueCents: number;
  sourceUrl: string;
  ip: string | null;
  attribution: OrderAttribution;
  now: Date;
}): CapiEvent {
  return {
    event_name: a.name,
    event_time: unix(a.now),
    event_id: a.eventId,
    action_source: 'website',
    event_source_url: a.sourceUrl,
    user_data: capiUserData({ fbp: a.attribution.fbp, fbc: a.attribution.fbc, ip: a.ip, userAgent: a.attribution.userAgent }),
    custom_data: orderCustomData(a.lines, a.valueCents),
  };
}

/** The order outcomes the agency optimises for: the caller confirmed it, or the cash was collected. */
export function outcomeEvent(o: EventOrder, outcome: 'confirmed' | 'delivered', now: Date): CapiEvent {
  return {
    event_name: outcome === 'confirmed' ? 'ConfirmedOrder' : 'Delivered',
    event_time: unix(now),
    event_id: `${outcome}-${o.number}`,
    action_source: 'system_generated',
    user_data: capiUserData({
      phone: o.phone,
      name: o.name,
      customerId: o.customerId,
      fbp: o.metaFbp,
      fbc: o.metaFbc,
      userAgent: o.userAgent,
    }),
    custom_data: orderCustomData(o.lines, o.totalCents, o.number),
  };
}

/** Orders with their packs, in the shape the events need. */
export async function loadEventOrders(db: Db, orderIds: string[]): Promise<EventOrder[]> {
  if (orderIds.length === 0) return [];
  const [rows, items] = await Promise.all([
    db.select().from(orders).where(inArray(orders.id, orderIds)),
    db
      .select({ orderId: orderItems.orderId, bundleId: orderItems.bundleId, quantity: orderItems.quantity })
      .from(orderItems)
      .where(inArray(orderItems.orderId, orderIds)),
  ]);
  return rows.map((o) => ({
    number: o.number,
    status: o.status,
    locale: o.locale,
    name: o.name,
    phone: o.phone,
    customerId: o.customerId,
    totalCents: o.totalCents,
    metaFbp: o.metaFbp,
    metaFbc: o.metaFbc,
    userAgent: o.userAgent,
    lines: items.filter((i) => i.orderId === o.id).map((i) => ({ bundleId: i.bundleId, quantity: i.quantity })),
  }));
}

/** Send to IBADA's dataset with the token from the environment (does nothing until one is set). */
export function sendToMeta(events: CapiEvent[]): Promise<CapiResult> {
  const env = getEnv();
  return sendCapiEvents(events, { pixelId: metaPixelId(env), token: env.META_CAPI_TOKEN, testEventCode: env.META_TEST_EVENT_CODE });
}
