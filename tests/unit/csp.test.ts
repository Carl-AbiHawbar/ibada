import { expect, test } from 'vitest';
import { buildCsp } from '@/server/security/csp';

const directive = (csp: string, name: string) => csp.split(';').map((d) => d.trim()).find((d) => d.startsWith(`${name} `)) ?? '';

test('static storefront policy', () => {
  const s = buildCsp({ dev: false, supabaseHost: 'p.supabase.co', upgradeInsecure: true });
  expect(directive(s, 'script-src')).toBe("script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://connect.facebook.net https://analytics.tiktok.com");
  expect(s).toContain("frame-ancestors 'none'");
  expect(s).toContain("object-src 'none'");
  expect(s).toContain("base-uri 'self'");
  expect(s).toContain("form-action 'self'");
  expect(directive(s, 'img-src')).toContain('https://p.supabase.co');
  expect(directive(s, 'frame-src')).toBe('frame-src https://challenges.cloudflare.com https://www.facebook.com');
  expect(s).toContain('upgrade-insecure-requests');
  expect(s).not.toContain("'unsafe-eval'");
});

test('nonce policy drops unsafe-inline for scripts but keeps inline styles', () => {
  const n = buildCsp({ nonce: 'abc', dev: false });
  expect(directive(n, 'script-src')).toBe("script-src 'self' 'nonce-abc' 'strict-dynamic' https://challenges.cloudflare.com https://connect.facebook.net https://analytics.tiktok.com");
  expect(directive(n, 'style-src')).toBe("style-src 'self' 'unsafe-inline'");
});

test('development allows eval for React debugging; http origins are not upgraded', () => {
  const d = buildCsp({ dev: true });
  expect(directive(d, 'script-src')).toContain("'unsafe-eval'");
  expect(d).not.toContain('upgrade-insecure-requests');
});

test('the Meta Pixel may load its script and send its beacons, nothing wider', () => {
  for (const csp of [buildCsp({ dev: false }), buildCsp({ nonce: 'abc', dev: false })]) {
    expect(directive(csp, 'img-src')).toContain('https://www.facebook.com');
    expect(directive(csp, 'connect-src')).toContain('https://www.facebook.com');
    // Large events (advanced matching) are posted through a hidden frame to www.facebook.com/tr/.
    expect(directive(csp, 'frame-src')).toBe('frame-src https://challenges.cloudflare.com https://www.facebook.com');
    expect(directive(csp, 'form-action')).toBe("form-action 'self' https://www.facebook.com");
    expect(csp).not.toContain('*.facebook');
  }
});

test('the TikTok Pixel may load its script and send its events, nothing wider', () => {
  for (const csp of [buildCsp({ dev: false }), buildCsp({ nonce: 'abc', dev: false })]) {
    expect(directive(csp, 'script-src')).toContain('https://analytics.tiktok.com');
    expect(directive(csp, 'connect-src')).toContain('https://analytics.tiktok.com');
    expect(directive(csp, 'img-src')).toContain('https://analytics.tiktok.com');
    expect(csp).not.toContain('*.tiktok');
  }
});

test('the inline pixel loader is allowed by its hash on nonce pages only', () => {
  const nonced = buildCsp({ nonce: 'abc', dev: false, inlineScriptHash: 'sha256-xyz' });
  expect(directive(nonced, 'script-src')).toContain("'nonce-abc' 'sha256-xyz' 'strict-dynamic'");
  // A hash next to 'unsafe-inline' would switch 'unsafe-inline' off and break the static pages.
  const fixed = buildCsp({ dev: false, inlineScriptHash: 'sha256-xyz' });
  expect(directive(fixed, 'script-src')).toContain("'unsafe-inline'");
  expect(fixed).not.toContain('sha256-');
});
