import { Table, index, one } from '@tradk/db';
import { uuid, varchar, money, timestamp } from '@tradk/postgres';
import { Customers } from './customers.js';

export class Orders extends Table('orders') {
  id = uuid().primaryKey();
  customerId = uuid()
    .notNull()
    .references(() => Customers);
  status = varchar().notNull();
  total = money().notNull().default(0);
  createdAt = timestamp();

  customer = one(() => Customers, this.customerId);

  byCustomer = index(this.customerId);
}
