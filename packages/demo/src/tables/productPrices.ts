import { Table, index, uuid, string, decimal, date } from '@tradk/db';

/**
 * Cases:
 * - a table linked by a non-key column without a foreign key: products find
 *   their prices by SKU (`Products.prices`), so this table has no relation
 *   back and needs no import of `Products`
 * - composite index, in `constraints()`
 */
export default class extends Table('product_prices') {
  id = uuid().primaryKey().$defaultFn(() => crypto.randomUUID());
  sku = string().notNull();
  amount = decimal({ precision: 12, scale: 2 }).notNull();
  validFrom = date().notNull();

  protected constraints() {
    return [index([this.sku, this.validFrom])];
  }
}
