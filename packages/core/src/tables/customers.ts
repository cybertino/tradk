import { Table, many } from '@tradk/db';
import { uuid, varchar, timestamp } from '@tradk/postgres';
import { Orders } from './orders.js';

export class Customers extends Table('customers') {
  id = uuid().primaryKey();
  name = varchar();
  createdAt = timestamp();

  // The join is taken from Orders.customer, so it's defined only once.
  orders = many(() => Orders).inverseOf('customer');
}
