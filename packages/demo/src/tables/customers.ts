import { Table, many, uuid, string, timestamp } from '@tradk/db';
import Orders from './orders.js';

export default class extends Table('customers') {
  id = uuid().primaryKey();
  name = string();
  createdAt = timestamp();

  // The join is taken from Orders.customer, so it's defined only once.
  orders = many(() => Orders).inverseOf('customer');
}
