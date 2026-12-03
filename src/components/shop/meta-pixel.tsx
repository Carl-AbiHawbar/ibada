'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { metaTrack, startMetaPixel } from '@/lib/meta-pixel';

/** Starts the Meta Pixel and counts a PageView on the first load and on every client-side page change. */
export function MetaPixel({ pixelId }: { pixelId: string }) {
  const pathname = usePathname();
  useEffect(() => startMetaPixel(pixelId), [pixelId]);
  useEffect(() => metaTrack('PageView'), [pathname]);
  return null;
}

/** Meta's fallback for browsers without JavaScript (the base code's noscript image). */
export function MetaPixelNoscript({ pixelId }: { pixelId: string }) {
  return (
    <noscript>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img height={1} width={1} alt="" style={{ display: 'none' }} src={`https://www.facebook.com/tr?id=${pixelId}&ev=PageView&noscript=1`} />
    </noscript>
  );
}
