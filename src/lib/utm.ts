/** Cookie holding the UTMs of the latest ad click (set by the storefront when a landing link carries them). */
export const UTM_COOKIE = 'ibada_utm';
export const UTM_KEYS = ['source', 'medium', 'campaign', 'content'] as const;
export type Utm = Partial<Record<(typeof UTM_KEYS)[number], string>>;

const MAX_UTM = 150;

export const cleanUtmValue = (v: unknown, max = MAX_UTM) =>
  typeof v === 'string' && v.trim() ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max) : null;

/** UTMs from a landing URL's query string, or null when it has none. */
export function utmFromSearch(search: string): Utm | null {
  const q = new URLSearchParams(search);
  const utm: Utm = {};
  for (const k of UTM_KEYS) {
    const v = cleanUtmValue(q.get(`utm_${k}`));
    if (v) utm[k] = v;
  }
  return Object.keys(utm).length > 0 ? utm : null;
}
