import { shopError } from '../../../shared/utils/shopError.js';

/** Far from what the database and JavaScript can count, also once it's multiplied by a price. */
export const MAX_QUANTITY = 1_000_000;

export function checkQuantity(quantity: number): void {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new Error(
      `The quantity has to be a whole number from 1, not ${quantity}.`,
    );
  }

  if (quantity > MAX_QUANTITY) {
    throw shopError(
      'QUANTITY_TOO_HIGH',
      `An item can't have more than ${MAX_QUANTITY}.`,
      { max: MAX_QUANTITY },
    );
  }
}
