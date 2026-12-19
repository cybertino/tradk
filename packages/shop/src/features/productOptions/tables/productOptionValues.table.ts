import {
  Table,
  integer,
  one,
  randomUuid,
  unique,
  uuid,
  string,
} from '@tradk/db';

import { createdAt, updatedAt } from '../../../shared/columns/timestamps.js';
import { ProductOptions } from './productOptions.table.js';

/** A value of an option, e.g. "M". */
export class ProductOptionValues extends Table('product_option_values') {
  id = uuid().primaryKey().default(randomUuid());

  optionId = uuid()
    .notNull()
    .references(() => ProductOptions, { onDelete: 'cascade' });

  code = string().notNull();
  name = string().notNull();
  sortOrder = integer().notNull().default(0);
  createdAt = createdAt();
  updatedAt = updatedAt();

  option = one(() => ProductOptions, this.optionId);

  protected constraints() {
    return [unique([this.optionId, this.code])];
  }
}
