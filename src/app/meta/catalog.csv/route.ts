import { getEnv } from '@/env';
import { listActiveProducts } from '@/server/catalog';
import { getDb } from '@/server/db/client';
import { catalogFeedCsv } from '@/server/meta/catalog-feed';

/** Data feed for the Meta catalog (Commerce Manager fetches it on a schedule). Read fresh on each fetch. */
export async function GET() {
  const csv = catalogFeedCsv(await listActiveProducts(getDb()), getEnv().SITE_URL);
  return new Response(csv, {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'public, max-age=300' },
  });
}
