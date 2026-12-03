import 'server-only';
import { cookies, headers } from 'next/headers';
import { getClientIp } from '../crypto';
import { parseAttribution, UTM_COOKIE } from '../meta/attribution';
import type { OrderAttribution } from '../orders/place-order';

export const SESSION_COOKIE = 'ibada_sid';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const isSessionId = (v: string | undefined | null): v is string => !!v && UUID.test(v);

/** Visitor IP as seen by the hosting proxy. */
export async function requestIp(): Promise<string | null> {
  return getClientIp(await headers());
}

/** Anonymous funnel session id from the first-party cookie, if present and well-formed. */
export async function requestSessionId(): Promise<string | null> {
  const v = (await cookies()).get(SESSION_COOKIE)?.value;
  return isSessionId(v) ? v : null;
}

/** Ad attribution for an order or checkout: Meta's _fbp/_fbc cookies, the landing UTMs and the user agent. */
export async function requestAttribution(): Promise<OrderAttribution> {
  const [c, h] = await Promise.all([cookies(), headers()]);
  const rawUtm = c.get(UTM_COOKIE)?.value ?? null;
  let utmCookie = rawUtm;
  try {
    if (rawUtm?.startsWith('%7B')) utmCookie = decodeURIComponent(rawUtm);
  } catch {
    utmCookie = null;
  }
  return parseAttribution({ fbp: c.get('_fbp')?.value, fbc: c.get('_fbc')?.value, utmCookie, userAgent: h.get('user-agent') });
}
