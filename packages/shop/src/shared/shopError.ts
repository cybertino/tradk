import { ActionError } from '@tradk/framework';

/** Why the shop's actions refuse something, as `error.code` of an `ActionError`. */
export type ShopErrorCode =
  /** `details`: `entity`, e.g. "Cart", and `id`. */
  | 'NOT_FOUND'
  /** The list to sort has other rows by now. */
  | 'LIST_CHANGED'
  // Catalog
  | 'CATEGORY_IN_ITSELF'
  | 'CATEGORY_NOT_EMPTY'
  | 'FACET_IN_USE'
  | 'FACET_VALUE_IN_USE'
  | 'LAST_VARIANT'
  | 'VARIANT_OPTIONS_INVALID'
  | 'VARIANT_OPTIONS_TAKEN'
  // Carts. `details`: `cartId`
  | 'CART_BEING_PAID'
  | 'CART_EMPTY'
  | 'CART_OF_ANOTHER_CUSTOMER'
  | 'CART_ORDERED'
  // `details`: `variantId` and `sku`
  | 'NOT_ENOUGH_STOCK'
  | 'VARIANT_UNAVAILABLE'
  // Orders. `details`: `orderId`
  | 'ORDER_CANCELLED'
  | 'ORDER_COMPLETED'
  // Quotes. `details`: `quoteId`
  | 'QUOTE_CANCELLED'
  | 'QUOTE_EXPIRED'
  | 'QUOTE_ORDERED'
  /** `details`: `total`, what it is now. */
  | 'TOTAL_CHANGED';

/** An error for an app to handle: `throw shopError('CART_EMPTY', ...)`. */
export function shopError(
  code: ShopErrorCode,
  message: string,
  details?: Record<string, unknown>,
): ActionError<ShopErrorCode> {
  return new ActionError(code, message, details);
}
