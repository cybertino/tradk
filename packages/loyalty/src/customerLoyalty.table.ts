import { integer, TableExtension } from '@tradk/db';
import { Customers } from '@tradk/shop';

export class CustomerLoyalty extends TableExtension(Customers, 'loyalty') {
  points = integer().notNull().default(0);
}
