import { Table, many, one, randomUuid, serial, string, uuid } from '@tradk/db';

import { createdAt, updatedAt } from '../../../shared/columns/timestamps.js';
import { LineItems, Quotes } from '../../quotes/tables/index.js';

export type OrderStatus = 'open' | 'completed' | 'cancelled';

/**
 * What the shop has to deliver. Only real orders are here: what isn't paid or
 * confirmed yet is just a quote. Who ordered, what and for how much is in its
 * quote too.
 */
export class Orders extends Table('orders') {
  id = uuid().primaryKey().default(randomUuid());

  /** Unique, so a quote can't be ordered twice. */
  quoteId = uuid()
    .notNull()
    .unique()
    .references(() => Quotes);

  /** For people, e.g. on the phone. Numbers can be skipped. */
  number = serial().unique();

  status = string().$type<OrderStatus>().notNull().default('open');

  /** When it was placed. */
  createdAt = createdAt();
  updatedAt = updatedAt();

  quote = one(() => Quotes, this.quoteId);

  /** The same rows as its quote's. */
  items = many(
    () => LineItems,
    (item) => ({
      from: [this.quoteId],
      to: [item.quoteId],
    }),
  ).orderBy((item) => item.sortOrder);
}
