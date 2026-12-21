const TURNSTILE = 'https://challenges.cloudflare.com';
// Meta Pixel: its script, and its beacons (image, sendBeacon, or a form posted through a hidden frame).
const META_SCRIPT = 'https://connect.facebook.net';
const META_BEACON = 'https://www.facebook.com';
// TikTok Pixel: its scripts and its events (fetch, sendBeacon or image) use this one host.
const TIKTOK = 'https://analytics.tiktok.com';

/**
 * Content-Security-Policy for a response.
 * - With a nonce (dynamic pages: admin, checkout, tracking): only nonce'd scripts run, plus the one inline
 *   script whose hash is given (the pixel loader, which the shared layout renders without knowing the nonce).
 * - Without (pre-rendered storefront pages): inline scripts allowed because nonces
 *   would force dynamic rendering; these pages never render user-supplied HTML.
 * Inline styles are allowed everywhere (charts, toasts, progress bars use style attributes).
 */
export function buildCsp(a: {
  nonce?: string;
  inlineScriptHash?: string | null;
  dev: boolean;
  supabaseHost?: string | null;
  upgradeInsecure?: boolean;
}): string {
  const script = a.nonce
    ? [`'self'`, `'nonce-${a.nonce}'`, ...(a.inlineScriptHash ? [`'${a.inlineScriptHash}'`] : []), `'strict-dynamic'`, TURNSTILE, META_SCRIPT, TIKTOK]
    : [`'self'`, `'unsafe-inline'`, TURNSTILE, META_SCRIPT, TIKTOK];
  if (a.dev) script.push(`'unsafe-eval'`);
  const images = [`'self'`, 'data:', 'blob:', META_BEACON, TIKTOK, ...(a.supabaseHost ? [`https://${a.supabaseHost}`] : [])];

  const directives = [
    `default-src 'self'`,
    `script-src ${script.join(' ')}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src ${images.join(' ')}`,
    `font-src 'self'`,
    `connect-src 'self' ${TURNSTILE} ${META_BEACON} ${TIKTOK}${a.dev ? ' ws:' : ''}`,
    `frame-src ${TURNSTILE} ${META_BEACON}`,
    `worker-src 'self'`,
    `manifest-src 'self'`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self' ${META_BEACON}`,
    `frame-ancestors 'none'`,
  ];
  if (a.upgradeInsecure) directives.push('upgrade-insecure-requests');
  return directives.join('; ');
}
