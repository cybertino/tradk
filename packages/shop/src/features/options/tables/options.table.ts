import {
  Table,
  integer,
  many,
  one,
  randomUuid,
  unique,
  uuid,
  string,
} from '@tradk/db';

import { createdAt, updatedAt } from '../../../shared/columns/timestamps.js';
import { Products } from '../../products/tables/index.js';
import { OptionValues } from './optionValues.table.js';

/** What a product's variants can differ by, e.g. "Size". Unlike facets, customers choose its value. */
export class Options extends Table('options') {
  id = uuid().primaryKey().default(randomUuid());

  /** The only product that has it. `null`: shared, for any product. Lists only have shared ones. */
  productId = uuid().references(() => Products, { onDelete: 'cascade' });

  code = string().notNull();
  name = string().notNull();
  /** Among the shared ones. A product has an order of its own in `ProductOptions`. */
  sortOrder = integer().notNull().default(0);
  createdAt = createdAt();
  updatedAt = updatedAt();

  product = one(() => Products, this.productId);

  values = many(() => OptionValues)
    .inverseOf('option')
    .orderBy((value) => value.sortOrder);

  protected constraints() {
    // Without `nullsNotDistinct`, shared ones could have the same code
    return [unique([this.productId, this.code], { nullsNotDistinct: true })];
  }
}
