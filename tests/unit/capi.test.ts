import { createHash } from 'node:crypto';
import { describe, expect, test, vi } from 'vitest';
import { capiUserData, orderCustomData, sendCapiEvents, type CapiEvent } from '@/server/meta/capi';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

describe('customer details for matching', () => {
  test('phone digits with country code, first and last name lowercased, country lb, all SHA-256', () => {
    const u = capiUserData({
      phone: '+96171123456',
      name: '  Rami  Haddad ',
      customerId: 'c-1',
      fbp: 'fb.1.1700000000000.123',
      fbc: 'fb.1.1700000000000.abc',
      ip: '185.1.2.3',
      userAgent: 'Mozilla/5.0',
    });
    expect(u).toEqual({
      ph: [sha('96171123456')],
      fn: [sha('rami')],
      ln: [sha('haddad')],
      country: [sha('lb')],
      external_id: [sha('c-1')],
      fbp: 'fb.1.1700000000000.123',
      fbc: 'fb.1.1700000000000.abc',
      client_ip_address: '185.1.2.3',
      client_user_agent: 'Mozilla/5.0',
    });
  });

  test('a single name is a first name; missing details are left out, never sent empty', () => {
    expect(capiUserData({ name: 'جورج', ip: null, userAgent: null })).toEqual({ fn: [sha('جورج')], country: [sha('lb')] });
  });
});

test('order data: value in USD, every pack once, item count and the order number', () => {
  expect(
    orderCustomData(
      [
        { bundleId: 'b-2', quantity: 1 },
        { bundleId: 'b-1', quantity: 2 },
      ],
      7997,
      1042,
    ),
  ).toEqual({
    currency: 'USD',
    value: 79.97,
    content_type: 'product',
    content_ids: ['b-2', 'b-1'],
    contents: [
      { id: 'b-2', quantity: 1 },
      { id: 'b-1', quantity: 2 },
    ],
    num_items: 3,
    order_id: '1042',
  });
});

describe('sending', () => {
  const event: CapiEvent = {
    event_name: 'Purchase',
    event_time: 1_800_000_000,
    event_id: 'order-1042',
    action_source: 'website',
    event_source_url: 'https://ibadashop.com/en/order/1042',
    user_data: { country: [sha('lb')] },
    custom_data: { currency: 'USD', value: 19.99 },
  };

  test('posts the events to the dataset with the token in the body, plus the test code when set', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ events_received: 1 }), { status: 200 }));
    const r = await sendCapiEvents([event], { pixelId: '123', token: 'TOKEN', testEventCode: 'TEST42', fetch: fetchMock });
    expect(r).toEqual({ ok: true, received: 1 });
    // One log line per accepted batch (names and count only) so deliveries can be checked in the host logs.
    expect(info).toHaveBeenCalledWith('Meta CAPI accepted', 'Purchase', 1);
    expect(JSON.stringify(info.mock.calls)).not.toContain('TOKEN');
    info.mockRestore();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://graph.facebook.com/v23.0/123/events');
    expect(url).not.toContain('TOKEN');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({ data: [event], access_token: 'TOKEN', test_event_code: 'TEST42' });
  });

  test('does nothing without a token or a pixel', async () => {
    const fetchMock = vi.fn();
    expect(await sendCapiEvents([event], { pixelId: '123', token: undefined, fetch: fetchMock })).toEqual({ ok: false, skipped: true });
    expect(await sendCapiEvents([event], { pixelId: null, token: 'TOKEN', fetch: fetchMock })).toEqual({ ok: false, skipped: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('never throws: Meta errors and network failures come back as a result', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const rejected = await sendCapiEvents([event], {
      pixelId: '123',
      token: 'TOKEN',
      fetch: async () => new Response(JSON.stringify({ error: { message: 'Invalid OAuth access token' } }), { status: 400 }),
    });
    expect(rejected).toEqual({ ok: false, error: 'Invalid OAuth access token' });
    const offline = await sendCapiEvents([event], {
      pixelId: '123',
      token: 'TOKEN',
      fetch: async () => {
        throw new Error('ECONNRESET');
      },
    });
    expect(offline).toEqual({ ok: false, error: 'ECONNRESET' });
    expect(JSON.stringify(err.mock.calls)).not.toContain('TOKEN');
    err.mockRestore();
  });
});
