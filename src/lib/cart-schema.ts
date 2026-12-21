import { z } from 'zod';
import { MAX_CART_LINES, MAX_LINE_QUANTITY, type CartLine } from './cart-types';

/** Server-side validation of carts sent by the browser; browser code uses cart-types.ts. */
export const cartLineSchema: z.ZodType<CartLine> = z.object({
  bundleId: z.uuid(),
  quantity: z.int().min(1).max(MAX_LINE_QUANTITY),
});

export const cartSchema = z.array(cartLineSchema).min(1).max(MAX_CART_LINES);
