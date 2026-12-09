'use client';

import { useTranslations } from 'next-intl';
import { formatUsd } from '@/lib/money';

/** The delivery cell of a cart or order summary: the fee, or "FREE". `testId` marks the amount. */
export function DeliveryAmount({ deliveryCents, testId }: { deliveryCents: number; testId: string }) {
  const tc = useTranslations('common');
  return deliveryCents > 0 ? (
    <span data-testid={testId} className="font-semibold text-navy">
      {formatUsd(deliveryCents)}
    </span>
  ) : (
    <span data-testid={testId} className="font-semibold text-blue">
      {tc('free')}
    </span>
  );
}
