import { Table, index, one, uuid, string, decimal, timestamp } from '@tradk/db';
import Customers from './customers.js';

export default class extends Table('orders') {
  id = uuid().primaryKey();
  customerId = uuid()
    .notNull()
    .references(() => Customers);
  status = string().notNull();
  total = decimal({ precision: 12, scale: 2 }).notNull().default(0);
  createdAt = timestamp();

  customer = one(() => Customers, this.customerId);

  protected constraints() {
    return [index(this.customerId)];
  }
}
