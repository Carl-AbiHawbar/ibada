'use client';

import { useEffect } from 'react';
import { startTikTokPixel } from '@/lib/tiktok-pixel';

/** Starts the TikTok Pixel once; TikTok's script counts client-side page changes by itself. */
export function TikTokPixel({ pixelId }: { pixelId: string }) {
  useEffect(() => startTikTokPixel(pixelId), [pixelId]);
  return null;
}
