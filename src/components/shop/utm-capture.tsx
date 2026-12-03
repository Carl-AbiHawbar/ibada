'use client';

import { useEffect } from 'react';
import { UTM_COOKIE, utmFromSearch } from '@/lib/utm';

const THIRTY_DAYS = 60 * 60 * 24 * 30;

/** Remembers the UTMs of the ad click that brought the visitor, so the order can record its source. */
export function UtmCapture() {
  useEffect(() => {
    const utm = utmFromSearch(window.location.search);
    if (!utm) return;
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${UTM_COOKIE}=${encodeURIComponent(JSON.stringify(utm))}; Max-Age=${THIRTY_DAYS}; Path=/; SameSite=Lax${secure}`;
  }, []);
  return null;
}
