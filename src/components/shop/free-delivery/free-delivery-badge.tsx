import { Truck } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

/**
 * Glowing "FREE DELIVERY" pill in the lower corner. It only tells shoppers delivery is free:
 * nothing to tap or fill in. The layout shows it only while the delivery fee is $0.
 */
export async function FreeDeliveryBadge() {
  const t = await getTranslations('freeDelivery');
  return (
    <p
      data-testid="free-delivery-badge"
      className="fd-button pointer-events-none fixed bottom-3 start-3 z-30 flex select-none items-center gap-1.5 rounded-full bg-blue px-3 py-2 text-xs font-extrabold uppercase tracking-wide text-white sm:bottom-4 sm:start-4 sm:gap-2 sm:px-4 sm:py-3 sm:text-sm shadow-[0_12px_30px_-10px_rgba(6,147,230,0.7)] [body[data-sticky-atc=on]_&]:bottom-[5.5rem] sm:[body[data-sticky-atc=on]_&]:bottom-24"
    >
      {/* Waves like the IBADA device emits: subtle, and off for reduced motion. */}
      <span className="fd-wave" aria-hidden />
      <span className="fd-wave fd-wave-late" aria-hidden />
      <Truck className="relative size-4 sm:size-5" aria-hidden />
      <span className="relative">{t('button')}</span>
    </p>
  );
}
