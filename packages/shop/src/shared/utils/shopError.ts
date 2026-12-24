import { ActionError, type ConstraintErrorCode } from '@tradk/framework';

/** Why the shop's actions refuse something, as `error.code` of an `ActionError`. */
export type ShopErrorCode =
  // `NOT_FOUND`, `ALREADY_EXISTS` and `IN_USE`
  | ConstraintErrorCode
  /** The list to sort has other rows by now. */
  | 'LIST_CHANGED'
  // Catalog
  /** `details`: `assetId`. */
  | 'ASSET_NOT_IMAGE'
  | 'CATEGORY_IN_ITSELF'
  | 'CATEGORY_NOT_EMPTY'
  | 'LAST_VARIANT'
  | 'VARIANT_OPTIONS_INVALID'
  | 'VARIANT_OPTIONS_TAKEN'
  // Carts. `details`: `cartId`, and `max` for the quantity
  | 'CART_BEING_PAID'
  | 'CART_EMPTY'
  | 'CART_OF_ANOTHER_CUSTOMER'
  | 'CART_ORDERED'
  | 'QUANTITY_TOO_HIGH'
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
