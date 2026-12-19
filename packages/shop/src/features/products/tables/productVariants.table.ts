import {
  Table,
  bigint,
  boolean,
  integer,
  many,
  one,
  randomUuid,
  unique,
  uuid,
  string,
  text,
} from '@tradk/db';

import { createdAt, updatedAt } from '../../../shared/columns/timestamps.js';
import { ProductOptionValues } from '../../productOptions/tables/index.js';
import { Products } from './products.table.js';
import { VariantOptionValues } from './variantOptionValues.table.js';

/** What's sold: every product has at least one. */
export class ProductVariants extends Table('product_variants') {
  id = uuid().primaryKey().default(randomUuid());

  productId = uuid()
    .notNull()
    .references(() => Products, { onDelete: 'cascade' });

  sku = string().notNull().unique();
  name = string();

  /** In the currency's smallest unit, e.g. cents. */
  price = bigint().notNull();
  /** The price before a discount, to show next to `price`. */
  compareAtPrice = bigint();

  /** How many there are, also those of open orders. `null`: not tracked. */
  stock = integer();
  /** How many of `stock` are for open orders. */
  reserved = integer().notNull().default(0);

  active = boolean().notNull().default(true);
  /** Can't be bought, but its product's link still works. */
  unavailable = boolean().notNull().default(false);

  /**
   * The ids of its option values, sorted and joined with commas, so no two
   * variants of a product have the same options. Empty without options.
   */
  optionsKey = text().notNull().default('');

  sortOrder = integer().notNull().default(0);
  createdAt = createdAt();
  updatedAt = updatedAt();

  product = one(() => Products, this.productId);

  /** Its value of each of the product's options, e.g. "Red" and "M". */
  optionValues = many(() => ProductOptionValues).through(
    () => VariantOptionValues,
    (link) => [link.variantId, link.optionValueId],
  );

  protected constraints() {
    return [unique([this.productId, this.optionsKey])];
  }
}
