import { many } from '@tradk/db';
import Customers from './customers.js';
import Purchases from './purchases.js';

/**
 * Case: adding relations to a table defined elsewhere (e.g. another
 * package). The subclass shares `customers`' table and keeps its relations
 * (`orders`); it can add relations but not columns.
 *
 * Two relations back to `Purchases`, each the inverse of a different
 * foreign key there.
 */
export default class extends Customers {
  purchases = many(() => Purchases).inverseOf('customer');
  referredPurchases = many(() => Purchases).inverseOf('referrer');
}
