'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { metaPageView } from '@/lib/meta-pixel';

/** Counts a PageView on every client-side page change; the landing itself is counted by the inline loader. */
export function MetaPageViews() {
  const pathname = usePathname();
  useEffect(() => metaPageView(pathname), [pathname]);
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
