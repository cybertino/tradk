import type { RowOf } from '@tradk/db';

import type { ProductVariants } from '../tables/index.js';

type Variant = RowOf<typeof ProductVariants>;

/** The variants that are shown in the shop, and whether each can be bought. */
export function shownVariants<V extends Variant>(
  variants: V[],
): (V & { available: boolean })[] {
  return variants
    .filter(({ active }) => active)
    .map((variant) => ({ ...variant, available: isAvailable(variant) }));
}

/** As far as the catalog knows. The cart also counts what's kept for others who are paying. */
function isAvailable({ unavailable, stock, reserved }: Variant): boolean {
  return !unavailable && (stock === null || stock > reserved);
}
