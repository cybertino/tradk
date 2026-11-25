import { Table, many, sql } from '@tradk/db';
import { uuid, varchar, timestamptz } from '@tradk/postgres';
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
  name = varchar().notNull();
  createdAt = timestamptz()
    .notNull()
    .default(sql`now()`);
  updatedAt = timestamptz().$onUpdateFn(() => sql`now()`);

  purchases = many(() => Purchases).inverseOf('store');
}
