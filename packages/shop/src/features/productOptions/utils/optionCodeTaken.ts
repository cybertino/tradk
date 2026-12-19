import type { ActionError } from '@tradk/framework';

import {
  shopError,
  type ShopErrorCode,
} from '../../../shared/utils/shopError.js';
import { ProductOptions } from '../tables/index.js';

/** The database only knows this of a product's own options, not of a shared one next to them. */
export function optionCodeTaken(code: string): ActionError<ShopErrorCode> {
  return shopError(
    'ALREADY_EXISTS',
    `A product can't have two options with the code "${code}".`,
    { entity: ProductOptions.tableName, fields: ['productId', 'code'] },
  );
}
