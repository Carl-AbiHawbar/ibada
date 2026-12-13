'use client';

import { useEffect } from 'react';
import { metaTrack, orderParams, purchaseEventId } from '@/lib/meta-pixel';
import { tiktokOrderParams, tiktokTrack } from '@/lib/tiktok-pixel';

const sentKey = (number: number) => `ibada:purchase-sent:${number}`;

/** Meta and TikTok Purchase on the thank-you page, once per order even if the page is reloaded or reopened. */
export function PurchasePixel({
  number,
  totalCents,
  packs,
}: {
  number: number;
  totalCents: number;
  packs: { bundleId: string | null; quantity: number }[];
}) {
  useEffect(() => {
    try {
      if (localStorage.getItem(sentKey(number))) return;
      localStorage.setItem(sentKey(number), '1');
    } catch {
      // Storage blocked: still send; Meta and TikTok deduplicate by the event ID.
    }
    metaTrack('Purchase', orderParams(packs, totalCents), purchaseEventId(number));
    tiktokTrack('Purchase', tiktokOrderParams(packs, totalCents), purchaseEventId(number));
    // Sent once for this order; the props never change on this page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [number]);
  return null;
}
