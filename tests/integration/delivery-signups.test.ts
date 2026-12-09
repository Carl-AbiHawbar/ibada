import { afterEach, beforeEach, expect, test } from 'vitest';
import { createTestDb, type TestDb } from '../helpers/db';
import { deliverySignups } from '@/server/db/schema';
import { deliverySignupsToCsv, listDeliverySignups, recordSubscriber } from '@/server/delivery-signups';

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
});
afterEach(() => t.close());

const answers = (over: Partial<Parameters<typeof recordSubscriber>[1]> = {}): Parameters<typeof recordSubscriber>[1] => ({
  name: 'Maya Khoury',
  phone: '+9613123456',
  pests: ['cockroaches', 'mosquitoes'],
  marketingOptIn: true,
  locale: 'en',
  ipHash: 'h',
  now: new Date('2026-10-01T10:00:00Z'),
  ...over,
});

test('records a checkout customer’s answers', async () => {
  await recordSubscriber(t.db, answers());
  expect(await t.db.select().from(deliverySignups)).toMatchObject([
    { name: 'Maya Khoury', email: null, phone: '+9613123456', marketingOptIn: true, pests: ['cockroaches', 'mosquitoes'], locale: 'en', ipHash: 'h' },
  ]);
});

test('one row per phone; later answers win and an earlier email is kept', async () => {
  await recordSubscriber(t.db, answers());
  await t.db.update(deliverySignups).set({ email: 'maya@example.com' });
  await recordSubscriber(t.db, answers({ name: 'Maya K.', pests: ['ants'], marketingOptIn: false, locale: 'ar', now: new Date('2026-10-05T10:00:00Z') }));
  const rows = await t.db.select().from(deliverySignups);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ name: 'Maya K.', email: 'maya@example.com', pests: ['ants'], marketingOptIn: false, locale: 'ar' });
  expect(rows[0]!.createdAt).toEqual(new Date('2026-10-01T10:00:00Z'));
});

test('lists newest first and exports CSV without spreadsheet formulas', async () => {
  await recordSubscriber(t.db, answers({ phone: '+96170111111', name: '=HYPERLINK("x")', now: new Date('2026-10-01T08:00:00Z') }));
  await recordSubscriber(t.db, answers({ phone: '+96170222222', marketingOptIn: false, now: new Date('2026-10-02T08:00:00Z') }));
  const rows = await listDeliverySignups(t.db, { limit: 50, offset: 0 });
  expect(rows.map((r) => r.phone)).toEqual(['+96170222222', '+96170111111']);

  const csv = deliverySignupsToCsv(rows).split('\r\n');
  expect(csv[0]).toBe('Date,Name,Phone,Email,Pests,WhatsApp offers,Language');
  expect(csv[1]).toContain(',70 222 222,,Cockroaches; Mosquitoes,No,en');
  expect(csv[2]).toContain(`"'=HYPERLINK(""x"")"`);
  expect(csv[2]).toContain(',Yes,');
});
