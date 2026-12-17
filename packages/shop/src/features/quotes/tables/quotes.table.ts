import {
  Table,
  bigint,
  index,
  many,
  one,
  randomUuid,
  string,
  text,
  timestamp,
  uuid,
} from '@tradk/db';

import { createdAt, updatedAt } from '../../../shared/columns/timestamps.js';
import { Carts } from '../../carts/tables/index.js';
import { Customers } from '../../customers/tables/index.js';
import { LineItems } from './lineItems.table.js';

/**
 * What someone can buy, at which price and until when: all that's needed to
 * make it an order once it's paid. Quotes that don't become orders are kept,
 * so there are no unpaid orders.
 */
export class Quotes extends Table('quotes') {
  id = uuid().primaryKey().default(randomUuid());

  /** What it was made from: `cart`, or one of a plugin, e.g. `subscription`. */
  source = string().notNull();

  cartId = uuid().references(() => Carts, { onDelete: 'set null' });
  /** Empty for a guest. */
  customerId = uuid().references(() => Customers, { onDelete: 'set null' });

  name = string();
  email = string();
  phone = string();

  country = string();
  region = string();
  city = string();
  /** The street, house and so on. */
  address = text();
  postalCode = string();

  /** From the customer, e.g. for the delivery. */
  note = text();

  /** Its ISO 4217 code, e.g. `EUR`. */
  currency = string({ length: 3 }).notNull();
  /** Of all its items, in the currency's smallest unit. */
  total = bigint().notNull();

  /** Until then its prices hold and its items are kept in stock for it. Empty: nothing is kept. */
  expiresAt = timestamp({ withTimezone: true });
  cancelledAt = timestamp({ withTimezone: true });

  createdAt = createdAt();
  updatedAt = updatedAt();

  cart = one(() => Carts, this.cartId);
  customer = one(() => Customers, this.customerId);

  items = many(() => LineItems)
    .inverseOf('quote')
    .orderBy((item) => item.sortOrder);

  protected constraints() {
    return [index(this.cartId), index(this.customerId), index(this.expiresAt)];
  }
}
