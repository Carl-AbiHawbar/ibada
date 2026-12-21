// Cart limits and types shared with the browser. Kept apart from cart-schema.ts, whose validation library
// (about 25 KB) every visitor would otherwise download before the shop responds.

export type L10n = { en: string; ar: string };

export const MAX_CART_LINES = 10;
export const MAX_LINE_QUANTITY = 10;

export type CartLine = { bundleId: string; quantity: number };
