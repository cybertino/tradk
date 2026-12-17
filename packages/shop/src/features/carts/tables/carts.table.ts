import {
  Table,
  index,
  many,
  one,
  randomUuid,
  timestamp,
  uuid,
} from '@tradk/db';

import { createdAt, updatedAt } from '../../../shared/columns/timestamps.js';
import { Customers } from '../../customers/tables/index.js';
import { CartItems } from './cartItems.table.js';

/** What someone may buy. Kept apart from orders, so abandoned carts aren't among them. */
export class Carts extends Table('carts') {
  id = uuid().primaryKey().default(randomUuid());

  /** Empty for a guest's cart. */
  customerId = uuid().references(() => Customers, { onDelete: 'cascade' });

  /** When it was ordered. It can't be changed since: the customer needs a new one. */
  checkedOutAt = timestamp({ withTimezone: true });

  createdAt = createdAt();
  /** Also set when its items change. */
  updatedAt = updatedAt();

  customer = one(() => Customers, this.customerId);

  items = many(() => CartItems)
    .inverseOf('cart')
    .orderBy((item) => item.sortOrder);

  protected constraints() {
    return [index(this.customerId)];
  }
}
