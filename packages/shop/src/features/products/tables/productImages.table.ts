import {
  Table,
  index,
  integer,
  one,
  randomUuid,
  uuid,
  string,
} from '@tradk/db';

import { createdAt, updatedAt } from '../../../shared/columns/timestamps.js';
import { Assets } from '../../assets/tables/index.js';
import { ProductVariants } from './productVariants.table.js';
import { Products } from './products.table.js';

export class ProductImages extends Table('product_images') {
  id = uuid().primaryKey().default(randomUuid());

  productId = uuid()
    .notNull()
    .references(() => Products, { onDelete: 'cascade' });

  /** The variant it shows, if it isn't for the whole product. */
  variantId = uuid().references(() => ProductVariants, {
    onDelete: 'set null',
  });

  assetId = uuid()
    .notNull()
    .references(() => Assets);

  alt = string();
  sortOrder = integer().notNull().default(0);
  createdAt = createdAt();
  updatedAt = updatedAt();

  product = one(() => Products, this.productId);
  asset = one(() => Assets, this.assetId);
  variant = one(() => ProductVariants, this.variantId);

  protected constraints() {
    return [
      index([this.productId, this.sortOrder]),
      index(this.variantId),
      index(this.assetId),
    ];
  }
}
