import { Table, index, many, one, randomUuid, uuid } from '@tradk/db';

import { createdAt, updatedAt } from '../../../shared/timestamps.js';
import { Customers } from '../../customers/tables/index.js';
import { CartItems } from './cartItems.table.js';

/** What someone may buy. Kept apart from orders, so abandoned carts can just be deleted. */
export class Carts extends Table('carts') {
  id = uuid().primaryKey().default(randomUuid());

  /** Empty for a guest's cart. */
  customerId = uuid().references(() => Customers, { onDelete: 'cascade' });

  createdAt = createdAt();
  /** Also set when its items change: carts that aren't used get deleted. */
  updatedAt = updatedAt();

  customer = one(() => Customers, this.customerId);

  items = many(() => CartItems)
    .inverseOf('cart')
    .orderBy((item) => item.sortOrder);

  protected constraints() {
    return [index(this.customerId), index(this.updatedAt)];
  }
}
