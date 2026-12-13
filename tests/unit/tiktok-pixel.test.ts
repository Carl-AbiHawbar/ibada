import { expect, test } from 'vitest';
import { tiktokOrderParams, tiktokPackParams } from '@/lib/tiktok-pixel';

const single = { id: 'b-1', name: 'Single Room Protection', priceCents: 1999 };

test('a product view sends the pack, its price and USD', () => {
  expect(tiktokPackParams(single)).toEqual({
    contents: [{ content_id: 'b-1', content_type: 'product', content_name: 'Single Room Protection', quantity: 1, price: 19.99 }],
    value: 19.99,
    currency: 'USD',
  });
});

test('add to cart multiplies the value by the quantity', () => {
  expect(tiktokPackParams(single, 2)).toMatchObject({ contents: [{ content_id: 'b-1', quantity: 2, price: 19.99 }], value: 39.98 });
});

test('checkout and purchase send each pack and the order total, skipping packs deleted since', () => {
  const lines = [
    { bundleId: 'b-2', quantity: 1 },
    { bundleId: 'b-1', quantity: 2 },
    { bundleId: null, quantity: 1 },
  ];
  expect(tiktokOrderParams(lines, 7997)).toEqual({
    contents: [
      { content_id: 'b-2', content_type: 'product', quantity: 1 },
      { content_id: 'b-1', content_type: 'product', quantity: 2 },
    ],
    value: 79.97,
    currency: 'USD',
  });
});
