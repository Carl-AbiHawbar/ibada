// Product feed for IBADA's Meta catalog: one row per pack, with the pack ID the pixel and the Conversions
// API send as content_ids, so Meta can match events to catalog items.
import type { ProductView } from '../catalog';

const COLUMNS = ['id', 'title', 'description', 'availability', 'condition', 'price', 'sale_price', 'link', 'image_link', 'brand'] as const;

const usd = (cents: number) => `${(cents / 100).toFixed(2)} USD`;
const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;

/** CSV in Meta's data-feed format. Packs without any photo are left out, since Meta rejects them. */
export function catalogFeedCsv(products: ProductView[], siteUrl: string): string {
  const rows = products.flatMap((p) =>
    p.bundles.flatMap((b) => {
      const image = b.imageUrl ?? p.images[0]?.url;
      if (!image) return [];
      const onSale = b.compareAtCents !== null && b.compareAtCents > b.priceCents;
      const row: Record<(typeof COLUMNS)[number], string> = {
        id: b.id,
        title: `${p.name.en} - ${b.name.en}`.slice(0, 150),
        description: p.description.en.replace(/\s+/g, ' ').trim().slice(0, 9999),
        availability: p.stockUnits >= b.units ? 'in stock' : 'out of stock',
        condition: 'new',
        price: usd(onSale ? b.compareAtCents! : b.priceCents),
        sale_price: onSale ? usd(b.priceCents) : '',
        link: `${siteUrl}/en/products/${p.slug}`,
        image_link: new URL(image, siteUrl).toString(),
        brand: 'IBADA',
      };
      return [COLUMNS.map((c) => cell(row[c])).join(',')];
    }),
  );
  return [COLUMNS.map(cell).join(','), ...rows].join('\n') + '\n';
}
