import { expect, test } from 'vitest';
import { catalogFeedCsv } from '@/server/meta/catalog-feed';
import type { BundleView, ProductView } from '@/server/catalog';

const bundle = (b: Partial<BundleView> & Pick<BundleView, 'id' | 'units' | 'priceCents'>): BundleView => ({
  name: { en: `Pack ${b.units}`, ar: '' },
  subtitle: { en: '', ar: '' },
  compareAtCents: null,
  badge: 'none',
  imageUrl: null,
  isDefault: false,
  savePercent: null,
  perUnitCents: b.priceCents,
  ...b,
});

const product: ProductView = {
  id: 'p-1',
  slug: 'ibada-one',
  name: { en: 'IBADA ONE', ar: 'عبادة' },
  tagline: { en: '', ar: '' },
  description: { en: 'Plug it in.\n\nCovers up to 50m², "quietly".', ar: '' },
  seoTitle: { en: '', ar: '' },
  seoDescription: { en: '', ar: '' },
  images: [{ id: 'i-1', url: '/images/products/main.webp', urlAr: null, alt: { en: '', ar: '' }, width: 1, height: 1 }],
  bundles: [
    bundle({ id: 'b-1', units: 1, priceCents: 1999, compareAtCents: 3000, name: { en: 'Single Room Protection', ar: '' } }),
    bundle({ id: 'b-4', units: 4, priceCents: 5999, imageUrl: 'https://cdn.example.com/four.webp' }),
  ],
  stockUnits: 3,
  inStock: true,
};

const parse = (csv: string) => {
  const [header, ...rows] = csv.trim().split('\n');
  const cells = (line: string) => [...line.matchAll(/"((?:[^"]|"")*)"/g)].map((m) => m[1]!.replace(/""/g, '"'));
  const keys = cells(header!);
  return rows.map((r) => Object.fromEntries(cells(r).map((v, i) => [keys[i], v])));
};

test('one row per pack, keyed by the pack ID the pixel sends as content_ids', () => {
  const rows = parse(catalogFeedCsv([product], 'https://ibadashop.com'));
  expect(rows.map((r) => r.id)).toEqual(['b-1', 'b-4']);
  expect(rows[0]).toMatchObject({
    title: 'IBADA ONE - Single Room Protection',
    description: 'Plug it in. Covers up to 50m², "quietly".',
    condition: 'new',
    brand: 'IBADA',
    link: 'https://ibadashop.com/en/products/ibada-one',
  });
});

test('the selling price is the price; a higher compare-at price makes it a sale', () => {
  const [single, four] = parse(catalogFeedCsv([product], 'https://ibadashop.com'));
  expect(single).toMatchObject({ price: '30.00 USD', sale_price: '19.99 USD' });
  expect(four).toMatchObject({ price: '59.99 USD', sale_price: '' });
});

test('images are absolute: the pack photo, else the first product photo', () => {
  const [single, four] = parse(catalogFeedCsv([product], 'https://ibadashop.com'));
  expect(single!.image_link).toBe('https://ibadashop.com/images/products/main.webp');
  expect(four!.image_link).toBe('https://cdn.example.com/four.webp');
});

test('a pack needing more units than are in stock is out of stock', () => {
  const [single, four] = parse(catalogFeedCsv([product], 'https://ibadashop.com'));
  expect(single!.availability).toBe('in stock');
  expect(four!.availability).toBe('out of stock');
});

test('packs with no photo at all are left out (Meta rejects them)', () => {
  const bare = { ...product, images: [], bundles: [product.bundles[0]!] };
  expect(parse(catalogFeedCsv([bare], 'https://ibadashop.com'))).toEqual([]);
});
