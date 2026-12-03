import { expect, test } from 'vitest';
import { addToCartParams, orderParams, viewContentParams } from '@/lib/meta-pixel';

const single = { id: 'b-1', name: 'Single Room Protection', priceCents: 1999 };

test('ViewContent sends the pack, its price and USD', () => {
  expect(viewContentParams(single)).toEqual({
    content_ids: ['b-1'],
    content_name: 'Single Room Protection',
    content_type: 'product',
    value: 19.99,
    currency: 'USD',
  });
});

test('AddToCart counts the quantity in num_items and value', () => {
  expect(addToCartParams(single, 2)).toEqual({
    content_ids: ['b-1'],
    content_name: 'Single Room Protection',
    content_type: 'product',
    contents: [{ id: 'b-1', quantity: 2 }],
    num_items: 2,
    value: 39.98,
    currency: 'USD',
  });
});

test('checkout and purchase send every pack once, the total and the item count', () => {
  const lines = [
    { bundleId: 'b-2', quantity: 1 },
    { bundleId: 'b-1', quantity: 2 },
    { bundleId: null, quantity: 1 },
  ];
  expect(orderParams(lines, 7997)).toEqual({
    content_ids: ['b-2', 'b-1'],
    contents: [
      { id: 'b-2', quantity: 1 },
      { id: 'b-1', quantity: 2 },
    ],
    content_type: 'product',
    num_items: 4,
    value: 79.97,
    currency: 'USD',
  });
});
