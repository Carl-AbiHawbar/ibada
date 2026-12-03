import { expect, test } from 'vitest';
import { parseAttribution, utmFromSearch } from '@/server/meta/attribution';

test('UTMs are read from the landing link, trimmed and capped', () => {
  expect(utmFromSearch('?utm_source=meta&utm_medium=paid_social&utm_campaign=Launch%20Nov&utm_content=Video%20A&x=1')).toEqual({
    source: 'meta',
    medium: 'paid_social',
    campaign: 'Launch Nov',
    content: 'Video A',
  });
  expect(utmFromSearch('?gclid=1')).toBeNull();
  expect(utmFromSearch(`?utm_campaign=${'x'.repeat(500)}`)?.campaign).toHaveLength(150);
});

test('Meta cookies, user agent and the UTM cookie become order attribution; junk is dropped', () => {
  expect(
    parseAttribution({
      fbp: 'fb.1.1764000000000.123456789',
      fbc: 'fb.1.1764000000000.IwAR0abc-_XYZ',
      utmCookie: JSON.stringify({ source: 'meta', medium: 'paid_social', campaign: 'Launch', content: 'Video A' }),
      userAgent: 'Mozilla/5.0 (iPhone)',
    }),
  ).toEqual({
    fbp: 'fb.1.1764000000000.123456789',
    fbc: 'fb.1.1764000000000.IwAR0abc-_XYZ',
    userAgent: 'Mozilla/5.0 (iPhone)',
    utm: { source: 'meta', medium: 'paid_social', campaign: 'Launch', content: 'Video A' },
  });

  expect(parseAttribution({ fbp: '<script>', fbc: 'x'.repeat(600), utmCookie: '{not json', userAgent: 'u'.repeat(900) })).toEqual({
    fbp: null,
    fbc: null,
    userAgent: 'u'.repeat(400),
    utm: undefined,
  });
});
