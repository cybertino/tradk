import { Model, one } from '@tradk/db';
import { order } from './order.table.js';
import { Customer } from '../customer/customer.model.js';

export class Order extends Model(order) {
  // The join is taken from the column's foreign key (.references()).
  customer = one(() => Customer, order.customerId);
}
