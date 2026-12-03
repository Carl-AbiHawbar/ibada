import { afterEach, beforeEach, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '../helpers/db';
import { seeded } from '../helpers/fixtures';
import { checkoutInput, orderContext } from '../helpers/orders';
import { placeOrder } from '@/server/orders/place-order';
import { loadEventOrders } from '@/server/meta/events';
import type { SeededCatalog } from '@/server/db/seed';

let t: TestDb;
let s: SeededCatalog;
beforeEach(async () => {
  t = await createTestDb();
  s = await seeded(t.db);
});
afterEach(() => t.close());

it('loads an order with its packs, status and Meta ids for the server events', async () => {
  const r = await placeOrder(
    t.db,
    checkoutInput(s.bundleIds.double, { name: 'Maya Khoury', phone: '70 999 888' }),
    orderContext({ attribution: { fbp: 'fb.1.1764000000000.7', userAgent: 'UA' } }),
  );
  if (!r.ok) throw new Error(r.error);
  const [o] = await loadEventOrders(t.db, [r.orderId]);
  expect(o).toMatchObject({
    number: r.orderNumber,
    status: 'new',
    name: 'Maya Khoury',
    phone: '+96170999888',
    metaFbp: 'fb.1.1764000000000.7',
    metaFbc: null,
    userAgent: 'UA',
    lines: [{ bundleId: s.bundleIds.double, quantity: 1 }],
  });
  expect(await loadEventOrders(t.db, [])).toEqual([]);
});
