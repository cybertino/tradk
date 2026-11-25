import { Table, index } from '@tradk/db';
import { uuid, varchar, money, date } from '@tradk/postgres';

/**
 * Cases:
 * - a table linked by a non-key column without a foreign key: products find
 *   their prices by SKU (`Products.prices`), so this table has no relation
 *   back and needs no import of `Products`
 * - composite index, in `constraints()`
 */
export default class extends Table('product_prices') {
  id = uuid().primaryKey().$defaultFn(() => crypto.randomUUID());
  sku = varchar().notNull();
  amount = money().notNull();
  validFrom = date().notNull();

  protected constraints() {
    return [index([this.sku, this.validFrom])];
  }
}
