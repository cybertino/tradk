import {
  Table,
  bigint,
  index,
  integer,
  one,
  randomUuid,
  string,
  uuid,
} from '@tradk/db';

import { createdAt, updatedAt } from '../../../shared/columns/timestamps.js';
import { CartItems } from '../../carts/tables/index.js';
import { ProductVariants } from '../../products/tables/index.js';
import { Quotes } from './quotes.table.js';

export type LineItemKind = 'product' | 'shipping' | 'fee';

/**
 * What's bought, shared by a quote and its order. Names and prices are copied,
 * so they stay as they were agreed when the catalog changes.
 */
export class LineItems extends Table('line_items') {
  id = uuid().primaryKey().default(randomUuid());

  quoteId = uuid()
    .notNull()
    .references(() => Quotes, { onDelete: 'cascade' });

  /** The item it was made from, e.g. for plugins to copy their columns. */
  cartItemId = uuid().references(() => CartItems, { onDelete: 'set null' });
  /** Only for products. Empty once the variant is deleted. */
  variantId = uuid().references(() => ProductVariants, {
    onDelete: 'set null',
  });

  kind = string().$type<LineItemKind>().notNull();

  /** The product's, or e.g. "Delivery". */
  name = string().notNull();
  variantName = string();
  sku = string();

  /** In the currency's smallest unit. */
  unitPrice = bigint().notNull();
  quantity = integer().notNull();
  total = bigint().notNull();

  sortOrder = integer().notNull().default(0);
  createdAt = createdAt();
  updatedAt = updatedAt();

  quote = one(() => Quotes, this.quoteId);
  variant = one(() => ProductVariants, this.variantId);

  protected constraints() {
    return [
      index([this.quoteId, this.sortOrder]),
      index(this.variantId),
      index(this.cartItemId),
    ];
  }
}
