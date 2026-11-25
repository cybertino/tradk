import { Table, many, one, primaryKey, index, unique } from '@tradk/db';
import { uuid, integer, varchar, money, timestamptz } from '@tradk/postgres';
import Customers from './customers.js';
import Stores from './stores.js';
import PurchaseLines from './purchaseLines.js';

/**
 * Cases:
 * - composite primary key: (storeId, number)
 * - foreign key to another package's table (`Customers` from `../tables`)
 * - two foreign keys to the same table: `customer` (required) and
 *   `referrer` (nullable → `Customers | null`)
 * - relation over a composite key, from the other side (`lines`)
 * - composite primary key, unique constraint and index, in `constraints()`
 */
export default class extends Table('purchases') {
  storeId = uuid().notNull().references(() => Stores);
  number = integer().notNull();
  customerId = uuid().notNull().references(() => Customers);
  referrerId = uuid().references(() => Customers);
  status = varchar().notNull().default('new');
  total = money().notNull().default(0);
  placedAt = timestamptz().notNull();

  store = one(() => Stores, this.storeId);
  customer = one(() => Customers, this.customerId);
  referrer = one(() => Customers, this.referrerId);
  lines = many(() => PurchaseLines).inverseOf('purchase');

  protected constraints() {
    return [
      primaryKey([this.storeId, this.number]),
      index([this.customerId, this.placedAt]),
      unique([this.customerId, this.referrerId]),
    ];
  }
}
