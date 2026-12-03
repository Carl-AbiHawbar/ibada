// Meta Conversions API: server copies of the pixel's checkout and purchase events (same event IDs, so Meta
// counts each once) and the order outcomes staff record in the admin. Sending never throws or blocks.
import { createHash } from 'node:crypto';

const GRAPH = 'https://graph.facebook.com/v23.0';
const TIMEOUT_MS = 8000;

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export type CapiUserData = {
  ph?: string[];
  fn?: string[];
  ln?: string[];
  country?: string[];
  external_id?: string[];
  fbp?: string;
  fbc?: string;
  client_ip_address?: string;
  client_user_agent?: string;
};

export type CapiEvent = {
  event_name: string;
  event_time: number;
  event_id: string;
  action_source: 'website' | 'system_generated';
  event_source_url?: string;
  user_data: CapiUserData;
  custom_data?: Record<string, unknown>;
};

/** Customer details in Meta's normalised, hashed form; anything missing is left out. */
export function capiUserData(a: {
  phone?: string | null;
  name?: string | null;
  customerId?: string | null;
  fbp?: string | null;
  fbc?: string | null;
  ip?: string | null;
  userAgent?: string | null;
}): CapiUserData {
  const u: CapiUserData = {};
  const digits = a.phone?.replace(/\D/g, '');
  if (digits) u.ph = [sha256(digits)];
  const names = (a.name ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (names.length > 0) u.fn = [sha256(names[0]!)];
  if (names.length > 1) u.ln = [sha256(names[names.length - 1]!)];
  u.country = [sha256('lb')];
  if (a.customerId) u.external_id = [sha256(a.customerId)];
  if (a.fbp) u.fbp = a.fbp;
  if (a.fbc) u.fbc = a.fbc;
  if (a.ip) u.client_ip_address = a.ip;
  if (a.userAgent) u.client_user_agent = a.userAgent;
  return u;
}

/** Value in USD, each pack once, the item count and (for orders) the order number. */
export function orderCustomData(lines: { bundleId: string | null; quantity: number }[], totalCents: number, orderNumber?: number) {
  const known = lines.filter((l): l is { bundleId: string; quantity: number } => l.bundleId !== null);
  return {
    currency: 'USD',
    value: Math.round(totalCents) / 100,
    content_type: 'product',
    content_ids: [...new Set(known.map((l) => l.bundleId))],
    contents: known.map((l) => ({ id: l.bundleId, quantity: l.quantity })),
    num_items: lines.reduce((n, l) => n + l.quantity, 0),
    ...(orderNumber !== undefined ? { order_id: String(orderNumber) } : {}),
  };
}

export type CapiResult = { ok: true; received: number } | { ok: false; skipped: true } | { ok: false; error: string };

/** Send events to the dataset. Without a token (or with the pixel off) it does nothing. */
export async function sendCapiEvents(
  events: CapiEvent[],
  opts: { pixelId: string | null; token: string | undefined; testEventCode?: string; fetch?: typeof fetch },
): Promise<CapiResult> {
  if (!opts.pixelId || !opts.token || events.length === 0) return { ok: false, skipped: true };
  const doFetch = opts.fetch ?? fetch;
  try {
    const res = await doFetch(`${GRAPH}/${opts.pixelId}/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        data: events,
        access_token: opts.token,
        ...(opts.testEventCode ? { test_event_code: opts.testEventCode } : {}),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = (await res.json().catch(() => ({}))) as { events_received?: number; error?: { message?: string } };
    if (!res.ok) {
      const error = body.error?.message ?? `HTTP ${res.status}`;
      console.error('Meta CAPI rejected events', events.map((e) => e.event_name).join(','), error);
      return { ok: false, error };
    }
    const received = body.events_received ?? events.length;
    console.info('Meta CAPI accepted', events.map((e) => e.event_name).join(','), received);
    return { ok: true, received };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.error('Meta CAPI request failed', events.map((e) => e.event_name).join(','), error);
    return { ok: false, error };
  }
}
