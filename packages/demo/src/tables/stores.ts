import { Table, many, sql, uuid, string, timestamp } from '@tradk/db';
import Purchases from './purchases.js';

/**
 * Cases:
 * - single-column primary key with an app-side default (`$defaultFn`)
 * - database-side default (`.default(sql`now()`)`)
 * - app-side value on every update (`$onUpdateFn`)
 * - one-to-many, joined through the target's `one()` (`inverseOf`)
 */
export default class extends Table('stores') {
  id = uuid()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
  name = string().notNull();
  createdAt = timestamp({ withTimezone: true })
    .notNull()
    .default(sql`now()`);
  updatedAt = timestamp({ withTimezone: true }).$onUpdateFn(() => sql`now()`);

  purchases = many(() => Purchases).inverseOf('store');
}
