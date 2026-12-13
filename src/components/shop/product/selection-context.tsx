'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocale } from 'next-intl';
import { trackBrowserEventAction } from '@/app/[locale]/(shop)/actions';
import { MAX_LINE_QUANTITY } from '@/lib/cart-schema';
import { addToCartParams, metaTrack, viewContentParams } from '@/lib/meta-pixel';
import { tiktokPackParams, tiktokTrack } from '@/lib/tiktok-pixel';
import { track } from '@/lib/track';
import type { BundleView, ProductView } from '@/server/catalog';
import { useCart } from '../cart/cart-provider';

type SelectionCtx = {
  product: ProductView;
  bundle: BundleView;
  select: (bundleId: string) => void;
  quantity: number;
  setQuantity: (n: number) => void;
  addToCart: () => void;
  /** Callback ref for the main add-to-cart button; the sticky bar watches it. */
  registerMainButton: (el: HTMLButtonElement | null) => void;
  mainButton: HTMLButtonElement | null;
};

const Ctx = createContext<SelectionCtx | null>(null);

/** Server copy of a pixel event, with the same event ID so Meta counts it once. */
function sendServerCopy(name: 'ViewContent' | 'AddToCart', eventId: string, locale: 'en' | 'ar', bundleId: string, quantity: number) {
  void trackBrowserEventAction({ name, eventId, locale, path: window.location.pathname, lines: [{ bundleId, quantity }] }).catch(() => {});
}

export function ProductSelectionProvider({ product, children }: { product: ProductView; children: ReactNode }) {
  const { addToCart: addLine } = useCart();
  const locale = useLocale() as 'en' | 'ar';
  const initial = product.bundles.find((b) => b.isDefault) ?? product.bundles[0]!;
  const [bundleId, setBundleId] = useState(initial.id);
  const [quantity, setQty] = useState(1);
  const [mainButton, registerMainButton] = useState<HTMLButtonElement | null>(null);

  useEffect(() => {
    track('view_product');
    const eventId = `view-${crypto.randomUUID()}`;
    const pack = { id: initial.id, name: initial.name.en, priceCents: initial.priceCents };
    metaTrack('ViewContent', viewContentParams(pack), eventId);
    tiktokTrack('ViewContent', tiktokPackParams(pack), eventId);
    sendServerCopy('ViewContent', eventId, locale, initial.id, 1);
    // The pack shown when the page opens; later pack changes are not new product views.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bundle = product.bundles.find((b) => b.id === bundleId) ?? initial;
  const setQuantity = useCallback((n: number) => setQty(Math.min(Math.max(1, Math.round(n) || 1), MAX_LINE_QUANTITY)), []);
  const addToCart = useCallback(() => {
    addLine(bundle.id, quantity);
    const eventId = `cart-${crypto.randomUUID()}`;
    const pack = { id: bundle.id, name: bundle.name.en, priceCents: bundle.priceCents };
    metaTrack('AddToCart', addToCartParams(pack, quantity), eventId);
    tiktokTrack('AddToCart', tiktokPackParams(pack, quantity), eventId);
    sendServerCopy('AddToCart', eventId, locale, bundle.id, quantity);
  }, [addLine, bundle, quantity, locale]);

  const value = useMemo(
    () => ({ product, bundle, select: setBundleId, quantity, setQuantity, addToCart, registerMainButton, mainButton }),
    [product, bundle, quantity, setQuantity, addToCart, mainButton],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSelectedBundle(): SelectionCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSelectedBundle must be used inside ProductSelectionProvider');
  return ctx;
}
