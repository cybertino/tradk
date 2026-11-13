import { Model, many } from '@tradk/db';
import { customer } from './customer.table.js';
import { Order } from '../order/order.model.js';

export class Customer extends Model(customer) {
  // The join is taken from Order.customer, so it's defined only once.
  orders = many(() => Order).inverseOf('customer');
}
