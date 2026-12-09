import { desc, sql } from 'drizzle-orm';
import { formatBeirut } from '@/lib/dates';
import { PEST_LABELS, type PestKey } from '@/lib/pests';
import { formatLebanesePhone } from '@/lib/phone';
import type { Db } from './db/client';
import { deliverySignups } from './db/schema';

export type SubscriberAnswers = {
  name: string;
  /** E.164, as checkout stores it. */
  phone: string;
  pests: PestKey[];
  marketingOptIn: boolean;
  locale: 'en' | 'ar';
  ipHash: string | null;
  now: Date;
};

/**
 * Add or update (by phone) a customer's checkout answers for the Subscribers list and export.
 * Rows from the old free-delivery form stay; a later order's answers replace theirs.
 */
export async function recordSubscriber(db: Db, a: SubscriberAnswers): Promise<void> {
  await db
    .insert(deliverySignups)
    .values({
      name: a.name,
      phone: a.phone,
      pests: a.pests,
      marketingOptIn: a.marketingOptIn,
      locale: a.locale,
      ipHash: a.ipHash,
      createdAt: a.now,
      updatedAt: a.now,
    })
    .onConflictDoUpdate({
      target: deliverySignups.phone,
      set: { name: a.name, pests: a.pests, marketingOptIn: a.marketingOptIn, locale: a.locale, updatedAt: a.now },
    });
}

export type DeliverySignupRow = typeof deliverySignups.$inferSelect;

export async function listDeliverySignups(db: Db, a: { limit: number; offset: number }): Promise<DeliverySignupRow[]> {
  return db.select().from(deliverySignups).orderBy(desc(deliverySignups.createdAt)).limit(a.limit).offset(a.offset);
}

export async function countDeliverySignups(db: Db): Promise<number> {
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(deliverySignups);
  return row?.n ?? 0;
}

function cell(value: string): string {
  let v = value;
  // Neutralize spreadsheet formulas typed into the form.
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** RFC 4180 CSV (CRLF) for mailing tools and spreadsheets. */
export function deliverySignupsToCsv(rows: DeliverySignupRow[]): string {
  const header = 'Date,Name,Phone,Email,Pests,WhatsApp offers,Language';
  const lines = rows.map((r) =>
    [
      formatBeirut(r.createdAt, 'datetime'),
      r.name,
      formatLebanesePhone(r.phone),
      r.email ?? '',
      r.pests.map((p) => PEST_LABELS[p as keyof typeof PEST_LABELS] ?? p).join('; '),
      r.marketingOptIn ? 'Yes' : 'No',
      r.locale,
    ]
      .map(cell)
      .join(','),
  );
  return [header, ...lines].join('\r\n');
}
