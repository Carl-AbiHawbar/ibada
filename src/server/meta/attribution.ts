import { cleanUtmValue, UTM_KEYS, type Utm } from '@/lib/utm';
import type { OrderAttribution } from '../orders/place-order';

export { UTM_COOKIE, utmFromSearch } from '@/lib/utm';

// Meta browser ids: fb.<subdomain index>.<creation ms>.<id or click id>.
const META_ID = /^fb\.\d\.\d{10,16}\.[\w.-]{1,500}$/;

/** Order attribution from the request: Meta's _fbp/_fbc cookies, the UTM cookie and the user agent. */
export function parseAttribution(a: {
  fbp?: string | null;
  fbc?: string | null;
  utmCookie?: string | null;
  userAgent?: string | null;
}): OrderAttribution {
  let utm: Utm | undefined;
  try {
    const raw = a.utmCookie ? (JSON.parse(a.utmCookie) as Record<string, unknown>) : null;
    if (raw && typeof raw === 'object') {
      const parsed: Utm = {};
      for (const k of UTM_KEYS) {
        const v = cleanUtmValue(raw[k]);
        if (v) parsed[k] = v;
      }
      if (Object.keys(parsed).length > 0) utm = parsed;
    }
  } catch {
    utm = undefined;
  }
  return {
    fbp: a.fbp && META_ID.test(a.fbp) ? a.fbp : null,
    fbc: a.fbc && META_ID.test(a.fbc) ? a.fbc : null,
    userAgent: cleanUtmValue(a.userAgent, 400),
    utm,
  };
}
