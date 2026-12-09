import { expect, test } from 'vitest';
import { navItemsFor } from '@/components/admin/nav-items';

test('staff see only day-to-day areas', () => {
  expect(navItemsFor('staff').map((i) => i.area)).toEqual([
    'home',
    'orders',
    'products',
    'inventory',
    'reviews',
    'customers',
    'notifications',
    'account',
  ]);
});

test('owners see everything', () => {
  expect(navItemsFor('owner')).toHaveLength(13);
  expect(navItemsFor('owner').map((i) => i.area)).toEqual(
    expect.arrayContaining(['discounts', 'settings', 'staff', 'activity', 'subscribers']),
  );
});

test('phone tab bar holds the four busiest areas', () => {
  expect(navItemsFor('owner').filter((i) => i.mobile === 'tab').map((i) => i.href)).toEqual([
    '/admin',
    '/admin/orders',
    '/admin/products',
    '/admin/customers',
  ]);
});

test('inventory and reviews sit under products', () => {
  const parents = Object.fromEntries(navItemsFor('owner').filter((i) => i.parent).map((i) => [i.area, i.parent]));
  expect(parents).toEqual({ inventory: '/admin/products', reviews: '/admin/products' });
});

test('subscribers (customers’ checkout answers) have their own sidebar item', () => {
  const item = navItemsFor('owner').find((i) => i.area === 'subscribers');
  expect(item).toMatchObject({ label: 'Subscribers', group: 'main', href: '/admin/subscribers' });
  expect(item?.parent).toBeUndefined();
});
