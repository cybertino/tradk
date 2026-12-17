import {
  Table,
  boolean,
  index,
  integer,
  one,
  randomUuid,
  uuid,
} from '@tradk/db';

import { createdAt, updatedAt } from '../../../shared/columns/timestamps.js';
import { ProductVariants } from '../../products/tables/index.js';
import { Carts } from './carts.table.js';

/** A variant in a cart. It has no price: a cart always shows the variant's current one. */
export class CartItems extends Table('cart_items') {
  id = uuid().primaryKey().default(randomUuid());

  cartId = uuid()
    .notNull()
    .references(() => Carts, { onDelete: 'cascade' });

  variantId = uuid()
    .notNull()
    .references(() => ProductVariants, { onDelete: 'cascade' });

  quantity = integer().notNull();

  /** Never combined with other items of its variant, e.g. because of an engraving a plugin adds. */
  separate = boolean().notNull().default(false);

  sortOrder = integer().notNull().default(0);
  createdAt = createdAt();
  updatedAt = updatedAt();

  cart = one(() => Carts, this.cartId);
  variant = one(() => ProductVariants, this.variantId);

  protected constraints() {
    return [index([this.cartId, this.sortOrder]), index(this.variantId)];
  }
}
