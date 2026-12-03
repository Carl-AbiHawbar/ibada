import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import { browserEvent, outcomeEvent, purchaseEvent, type EventOrder } from '@/server/meta/events';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const now = new Date('2026-12-03T18:00:00Z');
const seconds = Math.floor(now.getTime() / 1000);

const order: EventOrder = {
  number: 1042,
  status: 'new',
  locale: 'ar',
  name: 'Rami Haddad',
  phone: '+96171123456',
  customerId: 'c-1',
  totalCents: 2399,
  metaFbp: 'fb.1.1764000000000.1',
  metaFbc: null,
  userAgent: 'Mozilla/5.0 (iPhone)',
  lines: [{ bundleId: 'b-1', quantity: 1 }],
};

test('Purchase matches the browser event ID and carries the full customer match', () => {
  const e = purchaseEvent(order, { ip: '185.1.2.3', siteUrl: 'https://ibadashop.com', now });
  expect(e).toMatchObject({
    event_name: 'Purchase',
    event_id: 'order-1042',
    event_time: seconds,
    action_source: 'website',
    event_source_url: 'https://ibadashop.com/ar/order/1042',
    custom_data: { currency: 'USD', value: 23.99, num_items: 1, content_ids: ['b-1'], order_id: '1042' },
  });
  expect(e.user_data).toMatchObject({
    ph: [sha('96171123456')],
    fn: [sha('rami')],
    ln: [sha('haddad')],
    external_id: [sha('c-1')],
    fbp: 'fb.1.1764000000000.1',
    client_ip_address: '185.1.2.3',
    client_user_agent: 'Mozilla/5.0 (iPhone)',
  });
  expect(e.user_data.fbc).toBeUndefined();
});

test('ViewContent and AddToCart server copies reuse the browser event IDs and carry the page and browser', () => {
  const base = {
    lines: [{ bundleId: 'b-1', quantity: 1 }],
    valueCents: 1999,
    sourceUrl: 'https://ibadashop.com/ar',
    ip: '185.1.2.3',
    attribution: { fbp: 'fb.1.1764000000000.1', fbc: null, userAgent: 'UA' },
    now,
  };
  expect(browserEvent({ name: 'ViewContent', eventId: 'view-abc', ...base })).toMatchObject({
    event_name: 'ViewContent',
    event_id: 'view-abc',
    event_time: seconds,
    action_source: 'website',
    event_source_url: 'https://ibadashop.com/ar',
    custom_data: { currency: 'USD', value: 19.99, content_ids: ['b-1'], content_type: 'product' },
    user_data: { client_user_agent: 'UA', client_ip_address: '185.1.2.3' },
  });
  expect(browserEvent({ name: 'AddToCart', eventId: 'cart-abc', ...base })).toMatchObject({ event_name: 'AddToCart', event_id: 'cart-abc' });
});

test('InitiateCheckout reuses the browser event ID; no phone is known yet', () => {
  const e = browserEvent({
    name: 'InitiateCheckout',
    eventId: 'checkout-abc',
    lines: [{ bundleId: 'b-2', quantity: 2 }],
    valueCents: 7598,
    sourceUrl: 'https://ibadashop.com/en/checkout',
    ip: '185.1.2.3',
    attribution: { fbp: 'fb.1.1764000000000.1', fbc: null, userAgent: 'UA' },
    now,
  });
  expect(e).toMatchObject({
    event_name: 'InitiateCheckout',
    event_id: 'checkout-abc',
    action_source: 'website',
    event_source_url: 'https://ibadashop.com/en/checkout',
    custom_data: { value: 75.98, num_items: 2, content_ids: ['b-2'] },
    user_data: { fbp: 'fb.1.1764000000000.1', client_ip_address: '185.1.2.3', client_user_agent: 'UA' },
  });
  expect(e.user_data.ph).toBeUndefined();
});

test('order outcomes become ConfirmedOrder and Delivered, one per order', () => {
  const confirmed = outcomeEvent(order, 'confirmed', now);
  expect(confirmed).toMatchObject({
    event_name: 'ConfirmedOrder',
    event_id: 'confirmed-1042',
    event_time: seconds,
    action_source: 'system_generated',
    custom_data: { value: 23.99, currency: 'USD', order_id: '1042' },
    user_data: { ph: [sha('96171123456')], fbp: 'fb.1.1764000000000.1', client_user_agent: 'Mozilla/5.0 (iPhone)' },
  });
  expect(outcomeEvent(order, 'delivered', now)).toMatchObject({ event_name: 'Delivered', event_id: 'delivered-1042' });
});
